import {
  ANSWER_MAX,
  type FinalResult,
  type NextRound,
  type Phase,
  type RoomView,
  type VoteResult,
} from "../shared/types";
import type { GameConfig } from "./config";
import { GameError } from "./errors";
import {
  groupAnswers,
  mergeGroups,
  pairKey,
  RejectedPairs,
  scoreGroups,
  votePasses,
  type Group,
} from "./matching";
import { PromptPicker } from "./prompts";
import { charCount, cleanAnswer, cleanName, sameName } from "./text";
import { PausableTimer } from "./timer";

export interface Player {
  id: string;
  secret: string;
  name: string;
  avatar: number;
  /** What everyone sees. Turns false only after the short grace period. */
  connected: boolean;
  /** Whether a live socket is attached right now. */
  hasSocket: boolean;
  dropTimer: NodeJS.Timeout | null;
  score: number;
  /** False for late joiners until the next round starts. */
  playing: boolean;
  answer: string | null;
  submitted: boolean;
  proposed: boolean;
}

interface Round {
  number: number;
  level: number;
  prompt: string;
  writeMs: number;
}

interface Vote {
  id: number;
  proposerId: string;
  a: Group;
  b: Group;
  votes: Map<string, boolean>;
  timer: PausableTimer;
}

export interface RoomHooks {
  onChange: () => void;
  onExpire: () => void;
}

export class Room {
  readonly players: Player[] = [];
  phase: Phase = "lobby";
  phaseId = 1;
  hostId = "";
  paused = false;
  /** True when the host's 15 seconds ran out while nobody else was connected. */
  private hostVacant = false;
  private hostTimer: NodeJS.Timeout | null = null;
  private expiryTimer: NodeJS.Timeout | null = null;
  round: Round | null = null;
  groups: Group[] = [];
  private blankIds: string[] = [];
  private vote: Vote | null = null;
  private lastVote: VoteResult | null = null;
  private voteCounter = 0;
  private rejected = new RejectedPairs();
  private roundPoints = new Map<string, number>();
  /** How often each pair of players has matched in this game. */
  private pairCounts = new Map<string, number>();
  private readonly picker = new PromptPicker();
  private playedPrompts: string[] = [];
  private final: FinalResult | null = null;
  private timer: PausableTimer | null = null;
  private seatCounter = 0;

  constructor(
    readonly code: string,
    private readonly config: GameConfig,
    private readonly hooks: RoomHooks,
  ) {}

  // ---- Seats ----------------------------------------------------------------

  findBySecret(secret: string): Player | undefined {
    return this.players.find((p) => p.secret === secret);
  }

  join(secret: string, rawName: unknown): Player {
    const existing = this.findBySecret(secret);
    if (existing) return existing;

    const name = cleanName(rawName);
    if (this.players.some((p) => sameName(p.name, name))) throw new GameError("name_taken");
    if (this.players.length >= this.config.maxPlayers) throw new GameError("full");

    const usedAvatars = new Set(this.players.map((p) => p.avatar));
    let avatar = 0;
    while (usedAvatars.has(avatar)) avatar++;

    const player: Player = {
      id: `p${++this.seatCounter}`,
      secret,
      name,
      avatar,
      connected: false,
      hasSocket: false,
      dropTimer: null,
      score: 0,
      playing: false,
      answer: null,
      submitted: false,
      proposed: false,
    };
    this.players.push(player);
    if (!this.hostId) this.hostId = player.id;
    return player;
  }

  connect(player: Player): void {
    if (player.dropTimer) clearTimeout(player.dropTimer);
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    player.dropTimer = null;
    this.expiryTimer = null;
    player.hasSocket = true;
    player.connected = true;

    const host = this.players.find((p) => p.id === this.hostId);
    if (!host || this.hostVacant) this.makeHost(player);
    else if (host === player) this.stopHostTimer();

    if (this.updatePause()) {
      // Whoever the game was waiting for may be the only one still missing.
      if (this.endWriteIfAllIn() || this.endVoteIfAllIn()) return;
    }
    this.hooks.onChange();
  }

  /** Called when a socket drops. A quick refresh comes back before anyone notices. */
  disconnect(player: Player): void {
    if (!player.hasSocket) return;
    player.hasSocket = false;
    player.dropTimer = setTimeout(() => this.markOffline(player), this.config.dropGraceMs);
    if (player.id === this.hostId) {
      this.stopHostTimer();
      this.hostTimer = setTimeout(() => this.passHost(), this.config.hostGoneMs);
    }
    this.expireIfEmpty();
  }

  private markOffline(player: Player): void {
    player.dropTimer = null;
    player.connected = false;
    this.updatePause();
    if (!this.paused && (this.endWriteIfAllIn() || this.endVoteIfAllIn())) return;
    this.hooks.onChange();
  }

  /** Leaving on purpose frees the seat, but only between games. */
  leave(player: Player): void {
    if (this.phase !== "lobby" && this.phase !== "final") return this.disconnect(player);
    this.removeSeat(player);
    if (player.id === this.hostId) this.passHost();
    this.expireIfEmpty();
    this.hooks.onChange();
  }

  /** Lets the host free a seat whose owner closed the tab and can't come back to it. */
  removeOffline(host: Player, id: unknown): void {
    this.requireHost(host);
    const target = this.players.find((p) => p.id === id);
    if (this.phase !== "lobby" || !target || target.connected) throw new GameError("bad_request");
    this.removeSeat(target);
    this.hooks.onChange();
  }

  private removeSeat(player: Player): void {
    if (player.dropTimer) clearTimeout(player.dropTimer);
    player.dropTimer = null;
    player.hasSocket = false;
    this.players.splice(this.players.indexOf(player), 1);
  }

  private expireIfEmpty(): void {
    if (this.expiryTimer || this.players.some((p) => p.hasSocket)) return;
    this.expiryTimer = setTimeout(() => this.hooks.onExpire(), this.config.emptyRoomMs);
  }

  // ---- Host -------------------------------------------------------------------

  private passHost(): void {
    this.stopHostTimer();
    const next = this.players.find((p) => p.hasSocket && p.id !== this.hostId);
    if (!next) {
      this.hostVacant = true;
      return;
    }
    this.makeHost(next);
    this.hooks.onChange();
  }

  private makeHost(player: Player): void {
    this.stopHostTimer();
    this.hostVacant = false;
    this.hostId = player.id;
  }

  private stopHostTimer(): void {
    if (this.hostTimer) clearTimeout(this.hostTimer);
    this.hostTimer = null;
  }

  // ---- Pausing ----------------------------------------------------------------

  /** Freezes the game below the minimum number of players. Returns true when it just continued. */
  private updatePause(): boolean {
    const inGame = this.phase === "write" || this.phase === "reveal" || this.phase === "scores";
    const tooFew = inGame && this.connectedCount < this.config.minPlayers;
    if (tooFew === this.paused) return false;
    this.paused = tooFew;
    if (tooFew) {
      this.timer?.pause();
      this.vote?.timer.pause();
      return false;
    }
    if (this.vote) this.vote.timer.resume();
    else this.timer?.resume();
    return true;
  }

  /** Offered to the host while the game is paused. The unfinished round doesn't count. */
  endGame(player: Player, phaseId: unknown): void {
    if (!this.paused || this.phaseId !== phaseId) throw new GameError("stale");
    this.requireHost(player);
    this.vote?.timer.pause();
    this.vote = null;
    this.paused = false;
    this.finish();
  }

  get connectedCount(): number {
    return this.players.filter((p) => p.connected).length;
  }

  // ---- Phases -----------------------------------------------------------------

  start(player: Player, phaseId: unknown): void {
    this.requirePhase("lobby", phaseId);
    this.requireHost(player);
    if (this.connectedCount < this.config.minPlayers) throw new GameError("need_players");
    for (const p of this.players) p.score = 0;
    this.pairCounts.clear();
    this.playedPrompts = [];
    this.startWrite(1);
  }

  /** The host can skip the wait on the scores screen. */
  next(player: Player, phaseId: unknown): void {
    this.requirePhase("scores", phaseId);
    this.requireHost(player);
    this.afterScores();
  }

  playAgain(player: Player, phaseId: unknown): void {
    this.requirePhase("final", phaseId);
    this.requireHost(player);
    this.round = null;
    this.final = null;
    for (const p of this.players) {
      p.score = 0;
      p.playing = false;
      p.answer = null;
      p.submitted = false;
    }
    this.setPhase("lobby", null);
  }

  private setPhase(phase: Phase, durationMs: number | null, onDone: () => void = () => {}): void {
    this.timer?.pause();
    this.phase = phase;
    this.phaseId++;
    this.timer = durationMs === null ? null : new PausableTimer(durationMs, onDone);
    this.timer?.resume();
    this.hooks.onChange();
  }

  private startWrite(number: number): void {
    const { level, writeMs } = this.levelOf(number);
    const prompt = this.picker.pick(level, this.playedPrompts);
    this.playedPrompts.push(prompt);
    this.round = { number, level, prompt, writeMs };
    this.groups = [];
    this.blankIds = [];
    this.lastVote = null;
    this.rejected = new RejectedPairs();
    this.roundPoints = new Map();
    for (const p of this.players) {
      p.playing = true;
      p.answer = null;
      p.submitted = false;
      p.proposed = false;
    }
    this.setPhase("write", this.round.writeMs, () => this.startReveal());
  }

  submit(player: Player, phaseId: unknown, text: unknown): void {
    this.requirePhase("write", phaseId);
    if (!player.playing) throw new GameError("not_playing");
    if (typeof text !== "string") throw new GameError("bad_request");
    if (charCount(text) > ANSWER_MAX) throw new GameError("too_long");
    player.answer = cleanAnswer(text);
    player.submitted = true;
    if (!this.endWriteIfAllIn()) this.hooks.onChange();
  }

  /** The write phase ends early once every connected player has an answer in. */
  private endWriteIfAllIn(): boolean {
    if (this.phase !== "write") return false;
    const writers = this.players.filter((p) => p.playing && p.connected);
    if (writers.length === 0 || !writers.every((p) => p.submitted)) return false;
    this.startReveal();
    return true;
  }

  private startReveal(): void {
    const writers = this.players.filter((p) => p.playing);
    const { groups, blankIds } = groupAnswers(writers.map((p) => ({ playerId: p.id, text: p.answer })));
    this.groups = groups;
    this.blankIds = blankIds;
    this.setPhase("reveal", this.config.revealMs, () => this.startScores());
  }

  /** The only place points are given. Runs once per round, when the reveal timer ends. */
  private startScores(): void {
    if (this.phase !== "reveal") return;
    this.roundPoints = scoreGroups(this.groups, this.config.matchPoints);
    for (const p of this.players) p.score += this.roundPoints.get(p.id) ?? 0;
    for (const { playerIds } of this.groups) {
      if (playerIds.length !== 2) continue;
      const key = pairKey(playerIds[0], playerIds[1]);
      this.pairCounts.set(key, (this.pairCounts.get(key) ?? 0) + 1);
    }
    this.setPhase("scores", this.config.scoresMs, () => this.afterScores());
  }

  private afterScores(): void {
    const upcoming = this.nextRound();
    if (upcoming) this.startWrite(upcoming.number);
    else this.finish();
  }

  private finish(): void {
    const played = this.players.filter((p) => p.playing);
    const top = Math.max(0, ...played.map((p) => p.score));
    const mostMatches = Math.max(0, ...this.pairCounts.values());
    this.final = {
      standings: played
        .map(({ id, name, avatar, score }) => ({ id, name, avatar, score }))
        .sort((a, b) => b.score - a.score),
      winnerIds: played.filter((p) => p.score === top).map((p) => p.id),
      bestPairs: [...this.pairCounts]
        .filter(([, count]) => count === mostMatches)
        .map(([key, count]) => {
          const [a, b] = key.split("|");
          return { a, b, count };
        }),
    };
    this.setPhase("final", null);
  }

  // ---- Levels -----------------------------------------------------------------

  private get totalRounds(): number {
    return this.config.levels.reduce((sum, level) => sum + level.rounds, 0);
  }

  private levelOf(roundNumber: number): { level: number; writeMs: number } {
    let last = 0;
    for (const [index, { rounds, writeMs }] of this.config.levels.entries()) {
      last += rounds;
      if (roundNumber <= last) return { level: index + 1, writeMs };
    }
    throw new Error(`There is no round ${roundNumber}`);
  }

  private nextRound(): NextRound | null {
    if (!this.round || this.round.number >= this.totalRounds) return null;
    const number = this.round.number + 1;
    const { level, writeMs } = this.levelOf(number);
    return { number, level, seconds: Math.round(writeMs / 1000), levelUp: level > this.round.level };
  }

  // ---- Merging ----------------------------------------------------------------

  propose(player: Player, phaseId: unknown, aId: unknown, bId: unknown): void {
    this.requirePhase("reveal", phaseId);
    if (!player.playing) throw new GameError("not_playing");
    if (this.vote) throw new GameError("vote_running");
    if (player.proposed) throw new GameError("already_proposed");
    const a = this.groups.find((g) => g.id === aId);
    const b = this.groups.find((g) => g.id === bId);
    if (!a || !b || a === b) throw new GameError("bad_request");
    if (this.rejected.blocks(a, b)) throw new GameError("pair_rejected");

    player.proposed = true;
    this.timer?.pause();
    this.vote = {
      id: ++this.voteCounter,
      proposerId: player.id,
      a,
      b,
      votes: new Map(),
      timer: new PausableTimer(this.config.voteMs, () => this.finishVote()),
    };
    this.vote.timer.resume();
    if (!this.endVoteIfAllIn()) this.hooks.onChange();
  }

  castVote(player: Player, phaseId: unknown, voteId: unknown, yes: unknown): void {
    this.requirePhase("reveal", phaseId);
    if (!this.vote || this.vote.id !== voteId) throw new GameError("stale");
    if (typeof yes !== "boolean") throw new GameError("bad_request");
    if (!this.votersFor(this.vote).includes(player)) throw new GameError("not_eligible");
    this.vote.votes.set(player.id, yes);
    if (!this.endVoteIfAllIn()) this.hooks.onChange();
  }

  /** Connected players in neither group. Late joiners wait for their first round. */
  private votersFor({ a, b }: Vote): Player[] {
    return this.players.filter(
      (p) => p.connected && p.playing && !a.playerIds.includes(p.id) && !b.playerIds.includes(p.id),
    );
  }

  /** No point waiting out the clock when everyone has voted, or when nobody can. */
  private endVoteIfAllIn(): boolean {
    const { vote } = this;
    if (!vote || !this.votersFor(vote).every((p) => vote.votes.has(p.id))) return false;
    this.finishVote();
    return true;
  }

  private finishVote(): void {
    const { vote } = this;
    if (!vote) return;
    vote.timer.pause();
    this.vote = null;
    const voters = this.votersFor(vote);
    const yes = voters.filter((p) => vote.votes.get(p.id)).length;
    const accepted = votePasses(yes, voters.length);
    this.lastVote = {
      id: vote.id,
      a: vote.a.labels.join(" + "),
      b: vote.b.labels.join(" + "),
      accepted,
      yes,
      voters: voters.length,
    };
    if (accepted) this.groups = mergeGroups(this.groups, vote.a, vote.b);
    else this.rejected.add(vote.a, vote.b);
    this.timer?.resume();
    this.hooks.onChange();
  }

  // ---- Checks -----------------------------------------------------------------

  /** Rejects anything meant for a phase that is over. */
  private requirePhase(phase: Phase, phaseId: unknown): void {
    if (this.phase !== phase || this.phaseId !== phaseId) throw new GameError("stale");
    if (this.paused) throw new GameError("paused");
    if (this.timer && this.timer.running && this.timer.remainingMs <= 0) throw new GameError("stale");
  }

  private requireHost(player: Player): void {
    if (player.id !== this.hostId) throw new GameError("not_host");
  }

  // ---- What one player is allowed to see --------------------------------------

  viewFor(me: Player): RoomView {
    const answersOpen = this.phase === "reveal" || this.phase === "scores";
    return {
      code: this.code,
      phase: this.phase,
      phaseId: this.phaseId,
      minPlayers: this.config.minPlayers,
      maxPlayers: this.config.maxPlayers,
      paused: this.paused,
      timer: this.timer?.view() ?? null,
      players: this.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        connected: p.connected,
        isHost: p.id === this.hostId,
        score: p.score,
        playing: p.playing,
        submitted: p.submitted,
      })),
      me: {
        id: me.id,
        isHost: me.id === this.hostId,
        playing: me.playing,
        answer: me.answer,
        submitted: me.submitted,
        usedProposal: me.proposed,
      },
      round: this.round && {
        number: this.round.number,
        total: this.totalRounds,
        level: this.round.level,
        prompt: this.round.prompt,
        seconds: Math.round(this.round.writeMs / 1000),
      },
      groups: answersOpen ? this.groups.map(({ id, labels, playerIds }) => ({ id, labels, playerIds })) : null,
      blankIds: answersOpen ? this.blankIds : [],
      blockedPairs: this.phase === "reveal" ? this.blockedPairs() : [],
      vote: this.voteFor(me),
      lastVote: answersOpen ? this.lastVote : null,
      roundPoints: this.phase === "scores" ? Object.fromEntries(this.roundPoints) : null,
      nextRound: this.phase === "scores" ? this.nextRound() : null,
      final: this.final,
    };
  }

  private voteFor(me: Player): RoomView["vote"] {
    const { vote } = this;
    if (!vote) return null;
    const voters = this.votersFor(vote);
    return {
      id: vote.id,
      proposerId: vote.proposerId,
      a: vote.a.id,
      b: vote.b.id,
      timer: vote.timer.view(),
      voterIds: voters.map((p) => p.id),
      votedCount: voters.filter((p) => vote.votes.has(p.id)).length,
      yesNeeded: Math.floor(voters.length / 2) + 1,
      canVote: voters.includes(me),
      myVote: vote.votes.get(me.id) ?? null,
    };
  }

  private blockedPairs(): [string, string][] {
    const blocked: [string, string][] = [];
    this.groups.forEach((a, i) => {
      for (const b of this.groups.slice(i + 1)) if (this.rejected.blocks(a, b)) blocked.push([a.id, b.id]);
    });
    return blocked;
  }

  destroy(): void {
    for (const p of this.players) if (p.dropTimer) clearTimeout(p.dropTimer);
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    this.stopHostTimer();
    this.timer?.pause();
    this.vote?.timer.pause();
  }
}

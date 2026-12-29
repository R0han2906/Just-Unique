// The contract between the server and every browser. Both sides import this file.

export type Phase = "lobby" | "write" | "reveal" | "scores" | "final";

export interface PublicPlayer {
  /** Public seat id. The secret id from sessionStorage is never sent to anyone else. */
  id: string;
  name: string;
  avatar: number;
  connected: boolean;
  isHost: boolean;
  score: number;
  /** False for late joiners until the next round starts. */
  playing: boolean;
  submitted: boolean;
}

export interface AnswerGroup {
  id: string;
  /** What people actually typed. More than one entry after a merge. */
  labels: string[];
  playerIds: string[];
}

export interface TimerView {
  remainingMs: number;
  totalMs: number;
  running: boolean;
}

export interface VoteView {
  id: number;
  proposerId: string;
  a: string;
  b: string;
  timer: TimerView;
  voterIds: string[];
  votedCount: number;
  yesNeeded: number;
  canVote: boolean;
  myVote: boolean | null;
}

export interface VoteResult {
  id: number;
  a: string;
  b: string;
  accepted: boolean;
  yes: number;
  voters: number;
}

export interface RoundInfo {
  number: number;
  total: number;
  level: number;
  prompt: string;
  seconds: number;
}

export interface NextRound {
  number: number;
  level: number;
  seconds: number;
  levelUp: boolean;
}

export interface PairStat {
  a: string;
  b: string;
  count: number;
}

export interface Standing {
  id: string;
  name: string;
  avatar: number;
  score: number;
}

/** A snapshot, so the result stays complete when someone leaves. */
export interface FinalResult {
  standings: Standing[];
  winnerIds: string[];
  /** The pair that matched most. More than one if they are level. */
  bestPairs: PairStat[];
}

export interface RoomView {
  code: string;
  phase: Phase;
  /** Goes up on every phase change. Clients echo it so stale events are rejected. */
  phaseId: number;
  minPlayers: number;
  maxPlayers: number;
  paused: boolean;
  timer: TimerView | null;
  players: PublicPlayer[];
  me: {
    id: string;
    isHost: boolean;
    playing: boolean;
    answer: string | null;
    submitted: boolean;
    usedProposal: boolean;
  };
  round: RoundInfo | null;
  /** Null until the reveal, so answers cannot leak early. */
  groups: AnswerGroup[] | null;
  blankIds: string[];
  /** Pairs of group ids that can no longer be proposed. */
  blockedPairs: [string, string][];
  vote: VoteView | null;
  lastVote: VoteResult | null;
  roundPoints: Record<string, number> | null;
  nextRound: NextRound | null;
  final: FinalResult | null;
}

export type ErrorCode =
  | "bad_request"
  | "bad_name"
  | "name_taken"
  | "expired"
  | "full"
  | "server_full"
  | "not_in_room"
  | "not_host"
  | "need_players"
  | "stale"
  | "paused"
  | "too_long"
  | "not_playing"
  | "vote_running"
  | "already_proposed"
  | "pair_rejected"
  | "not_eligible"
  | "rate_limited"
  | "offline";

export type Reply =
  | { ok: true; code?: string }
  | { ok: false; error: ErrorCode; message: string };

type Handler<P> = (payload: P, ack: (reply: Reply) => void) => void;

export interface ClientToServer {
  create: Handler<{ playerId: string; name: string }>;
  join: Handler<{ playerId: string; name: string; code: string }>;
  resume: Handler<{ playerId: string; code: string }>;
  sync: Handler<Record<string, never>>;
  leave: Handler<Record<string, never>>;
  start: Handler<{ phaseId: number }>;
  submit: Handler<{ phaseId: number; text: string }>;
  propose: Handler<{ phaseId: number; a: string; b: string }>;
  vote: Handler<{ phaseId: number; voteId: number; yes: boolean }>;
  next: Handler<{ phaseId: number }>;
  endGame: Handler<{ phaseId: number }>;
  playAgain: Handler<{ phaseId: number }>;
  removeOffline: Handler<{ id: string }>;
}

export interface ServerToClient {
  state: (view: RoomView) => void;
  /** The same player opened the game in a newer tab. */
  replaced: () => void;
}

export const NAME_MAX = 12;
export const ANSWER_MAX = 25;
/** Room code letters. I and O are left out because they look like 1 and 0. */
export const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const CODE_LENGTH = 4;

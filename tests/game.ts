import { vi } from "vitest";
import { defaultConfig, type GameConfig } from "../server/config";
import { GameError } from "../server/errors";
import { Room, type Player } from "../server/room";

/** Drives a Room directly on fake time, so 30-second phases take no time to test. */
export function makeRoom(names: string[], config: Partial<GameConfig> = {}) {
  const expired = vi.fn();
  const room = new Room("ABCD", { ...defaultConfig, ...config }, { onChange: () => {}, onExpire: expired });
  const add = (name: string) => {
    const player = room.join(`secret-${name}`, name);
    room.connect(player);
    return player;
  };
  const players = names.map(add);

  return {
    room,
    players,
    expired,
    add,
    start: () => room.start(players[0], room.phaseId),
    /** Submits one answer per player, in order. Null skips that player. */
    answer(...texts: (string | null)[]) {
      const { phaseId } = room;
      texts.forEach((text, i) => {
        if (text !== null) room.submit(players[i], phaseId, text);
      });
    },
    propose: (player: Player, a: string, b: string) =>
      room.propose(player, room.phaseId, groupId(room, a), groupId(room, b)),
    vote: (player: Player, yes: boolean) => room.castVote(player, room.phaseId, room.viewFor(player).vote?.id, yes),
    scores: () => players.map((p) => p.score),
  };
}

export function groupId(room: Room, label: string) {
  return room.groups.find((g) => g.labels.includes(label))?.id;
}

export function codeOf(action: () => unknown): string | null {
  try {
    action();
    return null;
  } catch (error) {
    if (error instanceof GameError) return error.code;
    throw error;
  }
}

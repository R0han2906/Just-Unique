import type { ErrorCode } from "../shared/types";

const messages: Record<ErrorCode, string> = {
  bad_request: "That didn't work. Try again.",
  bad_name: "Pick a nickname of 1 to 12 characters.",
  name_taken: "Someone here already has that nickname. Pick another one.",
  expired: "Room expired",
  full: "This room is full. 10 players is the limit.",
  server_full: "Too many rooms are open right now. Try again in a few minutes.",
  not_in_room: "You're not in this room any more. Join again.",
  not_host: "Only the host can do that.",
  need_players: "You need at least 4 connected players to start.",
  stale: "Too late, the game has moved on.",
  paused: "The game is paused.",
  too_long: "Keep it to 25 characters.",
  not_playing: "You're in from the next round.",
  vote_running: "Wait for the current vote to finish.",
  already_proposed: "You've already proposed a merge this round.",
  pair_rejected: "The group already said no to that pair.",
  not_eligible: "You can't vote on this one.",
  rate_limited: "Slow down a little and try again.",
  offline: "You're offline. Reconnecting…",
};

export class GameError extends Error {
  constructor(public readonly code: ErrorCode) {
    super(messages[code]);
  }
}

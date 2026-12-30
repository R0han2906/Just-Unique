export interface LevelConfig {
  rounds: number;
  writeMs: number;
}

export interface GameConfig {
  minPlayers: number;
  maxPlayers: number;
  matchPoints: number;
  levels: LevelConfig[];
  revealMs: number;
  voteMs: number;
  scoresMs: number;
  /** A dropped socket only counts as disconnected after this long, so a refresh is invisible. */
  dropGraceMs: number;
  hostGoneMs: number;
  emptyRoomMs: number;
  maxRooms: number;
  /** Per connection: how many events in a burst, and how many are earned back per second. */
  eventBurst: number;
  eventsPerSecond: number;
  /** Per IP address. Generous, because friends in one room share one Wi-Fi address. */
  joinBurst: number;
  joinsPerSecond: number;
}

export const defaultConfig: GameConfig = {
  minPlayers: 4,
  maxPlayers: 10,
  matchPoints: 3,
  levels: [
    { rounds: 3, writeMs: 30_000 },
    { rounds: 3, writeMs: 25_000 },
    { rounds: 3, writeMs: 20_000 },
  ],
  revealMs: 20_000,  // Reduced from 30s to 20s
  voteMs: 8_000,     // Reduced from 10s to 8s
  scoresMs: 8_000,   // Reduced from 10s to 8s
  dropGraceMs: 2_500,
  hostGoneMs: 15_000,
  emptyRoomMs: 10 * 60_000,
  maxRooms: 300,
  eventBurst: 20,
  eventsPerSecond: 5,
  joinBurst: 40,
  joinsPerSecond: 0.7,
};

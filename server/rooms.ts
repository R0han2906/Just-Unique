import { randomInt } from "node:crypto";
import { CODE_LENGTH, CODE_LETTERS } from "../shared/types";
import type { GameConfig } from "./config";
import { GameError } from "./errors";
import { Room } from "./room";

/** Every open room, held in memory. */
export class RoomManager {
  private rooms = new Map<string, Room>();

  constructor(
    private readonly config: GameConfig,
    private readonly onChange: (room: Room) => void,
    private readonly makeCode: () => string = randomCode,
  ) {}

  create(): Room {
    if (this.rooms.size >= this.config.maxRooms) throw new GameError("server_full");
    let code = this.makeCode();
    while (this.rooms.has(code)) code = this.makeCode();
    const room: Room = new Room(code, this.config, {
      onChange: () => this.onChange(room),
      onExpire: () => this.delete(code),
    });
    this.rooms.set(code, room);
    return room;
  }

  /** Throws "Room expired" for anything that is not an open room. */
  get(code: unknown): Room {
    const room = typeof code === "string" ? this.rooms.get(code.trim().toUpperCase()) : undefined;
    if (!room) throw new GameError("expired");
    return room;
  }

  delete(code: string): void {
    this.rooms.get(code)?.destroy();
    this.rooms.delete(code);
  }

  get size(): number {
    return this.rooms.size;
  }

  destroyAll(): void {
    for (const code of [...this.rooms.keys()]) this.delete(code);
  }
}

export function randomCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_LETTERS[randomInt(CODE_LETTERS.length)];
  return code;
}

import { NAME_MAX } from "../shared/types";
import { GameError } from "./errors";

/** Counts what people see as characters, so an emoji is not counted twice. */
export function charCount(text: string): number {
  return [...text].length;
}

/** Tidies a nickname and rejects empty or over-long ones. */
export function cleanName(raw: unknown): string {
  if (typeof raw !== "string" || raw.length > 200) throw new GameError("bad_name");
  // Invisible characters go first, otherwise "Ravi" plus a zero-width space would dodge the duplicate check.
  const name = raw
    .normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!name || charCount(name) > NAME_MAX) throw new GameError("bad_name");
  return name;
}

export function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** Drops control and text-direction characters that could scramble other people's screens. */
export function cleanAnswer(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u2028-\u202E\u2066-\u2069\uFEFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

import { CODE_LENGTH, CODE_LETTERS } from "./types";

const validCode = new RegExp(`^[${CODE_LETTERS}]{${CODE_LENGTH}}$`);
const inLink = new RegExp(`[?&]room=([a-z]{${CODE_LENGTH}})(?![a-z])`, "i");

/**
 * Finds the room code in whatever someone typed, pasted or scanned:
 * "abcd", "A B C D", or an invite link such as https://example.com/?room=ABCD.
 */
export function roomCodeFrom(text: string): string | null {
  const fromLink = inLink.exec(text)?.[1];
  const candidate = (fromLink ?? text.replace(/[\s-]/g, "")).toUpperCase();
  return validCode.test(candidate) ? candidate : null;
}

/** Keeps only letters, in capitals, while someone types into the code boxes. */
export function codeLetters(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, CODE_LENGTH);
}

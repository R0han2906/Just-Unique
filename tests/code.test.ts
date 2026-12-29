import { describe, expect, it } from "vitest";
import { codeLetters, roomCodeFrom } from "../shared/code";

describe("finding a room code in typed, pasted or scanned text", () => {
  it.each([
    ["ABCD", "ABCD"],
    ["abcd", "ABCD"],
    ["  wxyz\n", "WXYZ"],
    ["A B C D", "ABCD"],
    ["ab-cd", "ABCD"],
    ["https://just-unique.onrender.com/?room=WXYZ", "WXYZ"],
    ["http://localhost:3000/?room=wxyz", "WXYZ"],
    ["https://example.com/?from=share&room=QRST&x=1", "QRST"],
    ["Join room WXYZ https://just-unique.onrender.com/?room=WXYZ", "WXYZ"],
  ])("reads %j as %s", (text, code) => expect(roomCodeFrom(text)).toBe(code));

  it.each([
    "",
    "ABC",
    "ABCDE",
    "AB1D",
    "hello world",
    "ABIO",
    "https://example.com/",
    "https://example.com/?room=ABCDE",
    "https://example.com/?room=AB1D",
    "https://example.com/?room=OOII",
    "https://example.com/?broom=ABCD",
  ])("finds no code in %j", (text) => expect(roomCodeFrom(text)).toBeNull());

  it("keeps up to 4 capital letters while typing", () => {
    expect(codeLetters("a1b c")).toBe("ABC");
    expect(codeLetters("abcdef")).toBe("ABCD");
    expect(codeLetters("१२३")).toBe("");
  });
});

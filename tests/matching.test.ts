import { describe, expect, it } from "vitest";
import { groupAnswers, mergeGroups, normalize, RejectedPairs, scoreGroups, votePasses } from "../server/matching";

const answers = (...texts: (string | null)[]) => texts.map((text, i) => ({ playerId: `p${i + 1}`, text }));
const members = (texts: (string | null)[]) => groupAnswers(answers(...texts)).groups.map((g) => g.playerIds);

describe("cleaning answers", () => {
  it.each([
    ["  Masala   Chai ", "masala chai"],
    ["CHAI!!!", "chai"],
    ["chai ☕️", "chai"],
    ["👨‍👩‍👧 family", "family"],
    ["don't", "dont"],
    ["rock & roll", "rock roll"],
    ["ice-cream", "icecream"],
    ["1️⃣ day", "1 day"],
    ["🇮🇳 India", "india"],
    ["ℹ info", "info"],
  ])("cleans %j to %j", (raw, clean) => expect(normalize(raw)).toBe(clean));

  it.each([
    ["chips", "chip"],
    ["cars", "car"],
    ["bus", "bus"],
    ["gas", "gas"],
    ["yes", "yes"],
    ["samosas and momos", "samosa and momo"],
    ["Chips!", "chip"],
    ["s", "s"],
  ])('handles a trailing "s": %j to %j', (raw, clean) => expect(normalize(raw)).toBe(clean));

  it.each(["", "   ", "!!!", "🔥🔥", "...?", "₹"])("treats %j as blank", (raw) => expect(normalize(raw)).toBe(""));

  it("keeps Hindi vowel signs, so different words stay different", () => {
    expect(normalize("चाय!")).toBe("चाय");
    expect(normalize("दिन")).not.toBe(normalize("दान"));
  });
});

describe("grouping", () => {
  it("groups by cleaned answer and lists blanks separately", () => {
    const { groups, blankIds } = groupAnswers(answers("Chai", "chai!", "tea", null, "🔥"));
    expect(groups.map((g) => [g.labels, g.playerIds])).toEqual([
      [["Chai"], ["p1", "p2"]],
      [["tea"], ["p3"]],
    ]);
    expect(blankIds).toEqual(["p4", "p5"]);
  });

  it("puts pairs first", () => {
    expect(members(["a", "b", "b", "b", "c", "c"])).toEqual([["p5", "p6"], ["p2", "p3", "p4"], ["p1"]]);
  });
});

describe("scoring", () => {
  const score = (...texts: (string | null)[]) =>
    Object.fromEntries(scoreGroups(groupAnswers(answers(...texts)).groups, 3));

  it("gives 3 each to exactly two matching players", () => {
    expect(score("chai", "chai", "tea", "milk")).toEqual({ p1: 3, p2: 3 });
  });
  it("gives nothing to unique answers, groups of 3 or more, and blanks", () => {
    expect(score("a", "b", "c", "d")).toEqual({});
    expect(score("a", "a", "a", "b")).toEqual({});
    expect(score("a", "a", "a", "a")).toEqual({});
    expect(score(null, "!!", "", "b")).toEqual({});
  });
  it("scores several pairs in one round", () => {
    expect(score("a", "a", "b", "b", "c")).toEqual({ p1: 3, p2: 3, p3: 3, p4: 3 });
  });
});

describe("merging", () => {
  it("turns two singles into a scoring pair", () => {
    const { groups } = groupAnswers(answers("chai", "tea", "milk"));
    const merged = mergeGroups(groups, groups[0], groups[1]);
    expect(merged[0]).toMatchObject({ labels: ["chai", "tea"], playerIds: ["p1", "p2"] });
    expect(Object.fromEntries(scoreGroups(merged, 3))).toEqual({ p1: 3, p2: 3 });
  });

  it("can cost a pair its points when a third player joins", () => {
    const { groups } = groupAnswers(answers("chai", "chai", "tea"));
    expect(scoreGroups(mergeGroups(groups, groups[0], groups[1]), 3).size).toBe(0);
  });

  it("remembers a rejected pair in either order and inside bigger groups", () => {
    const { groups } = groupAnswers(answers("chai", "tea", "chaha"));
    const [chai, tea, chaha] = groups;
    const rejected = new RejectedPairs();
    rejected.add(chai, tea);
    expect(rejected.blocks(tea, chai)).toBe(true);
    expect(rejected.blocks(chai, chaha)).toBe(false);
    const bigger = mergeGroups(groups, chai, chaha)[0];
    expect(rejected.blocks(bigger, tea)).toBe(true);
  });

  it("needs more than half to say yes", () => {
    expect(votePasses(1, 1)).toBe(true);
    expect(votePasses(1, 2)).toBe(false);
    expect(votePasses(2, 3)).toBe(true);
    expect(votePasses(2, 4)).toBe(false);
    expect(votePasses(3, 4)).toBe(true);
    expect(votePasses(0, 0)).toBe(false);
  });
});

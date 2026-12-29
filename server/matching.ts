/** A set of players whose answers count as the same. */
export interface Group {
  id: string;
  /** Cleaned-up answers in this group. More than one after a merge. */
  keys: string[];
  /** What people actually typed, one entry per key. */
  labels: string[];
  playerIds: string[];
}

/**
 * Cleans an answer so small typing differences still match.
 * Returns "" for a blank answer.
 */
export function normalize(text: string): string {
  return (
    text
      // Emoji go before NFKC, which would otherwise turn a few of them into letters.
      .replace(/\p{Extended_Pictographic}|[\u200D\u20E3\uFE0E\uFE0F]/gu, "")
      .normalize("NFKC")
      .toLowerCase()
      // Keep letters, digits and vowel signs (needed for Hindi and other Indian scripts).
      .replace(/[^\p{L}\p{M}\p{N}\s]/gu, "")
      .replace(/\s+/g, " ")
      .trim()
      .split(" ")
      .map((word) => ([...word].length > 3 && word.endsWith("s") ? word.slice(0, -1) : word))
      .join(" ")
  );
}

export function groupAnswers(answers: { playerId: string; text: string | null }[]): {
  groups: Group[];
  blankIds: string[];
} {
  const byKey = new Map<string, Group>();
  const blankIds: string[] = [];

  for (const { playerId, text } of answers) {
    const key = normalize(text ?? "");
    if (!key) {
      blankIds.push(playerId);
      continue;
    }
    const group = byKey.get(key);
    if (group) group.playerIds.push(playerId);
    else byKey.set(key, { id: `g${byKey.size + 1}`, keys: [key], labels: [text!], playerIds: [playerId] });
  }

  // Pairs first, then crowds, then singles. The order then stays put while people tap.
  const rank = (group: Group) => (group.playerIds.length === 2 ? 0 : group.playerIds.length > 2 ? 1 : 2);
  const groups = [...byKey.values()].sort((a, b) => rank(a) - rank(b));
  return { groups, blankIds };
}

/** Replaces two groups with one, in the first group's place. */
export function mergeGroups(groups: Group[], a: Group, b: Group): Group[] {
  const merged: Group = {
    id: a.id,
    keys: [...a.keys, ...b.keys],
    labels: [...a.labels, ...b.labels],
    playerIds: [...a.playerIds, ...b.playerIds],
  };
  return groups.filter((g) => g !== b).map((g) => (g === a ? merged : g));
}

/** Exactly 2 matching players score. Everyone else gets nothing. */
export function scoreGroups(groups: Group[], points: number): Map<string, number> {
  const result = new Map<string, number>();
  for (const { playerIds } of groups) {
    if (playerIds.length === 2) playerIds.forEach((id) => result.set(id, points));
  }
  return result;
}

/** Remembers answers the group has refused to merge, even if they later sit inside bigger groups. */
export class RejectedPairs {
  private readonly pairs = new Set<string>();

  add(a: Group, b: Group): void {
    for (const x of a.keys) for (const y of b.keys) this.pairs.add(pairKey(x, y));
  }

  blocks(a: Group, b: Group): boolean {
    return a.keys.some((x) => b.keys.some((y) => this.pairs.has(pairKey(x, y))));
  }
}

export function pairKey(x: string, y: string): string {
  return x < y ? `${x}|${y}` : `${y}|${x}`;
}

/** More than half of the people allowed to vote must say yes. A tie or nobody to vote means no. */
export function votePasses(yes: number, voters: number): boolean {
  return yes > voters / 2;
}

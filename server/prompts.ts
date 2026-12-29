import bank from "./prompts.json";

export const promptBank: Record<string, string[]> = bank;

/** Picks random prompts and repeats none until a level's list is used up. */
export class PromptPicker {
  private readonly used = new Map<number, Set<string>>();

  constructor(private readonly prompts = promptBank) {}

  /** `playedThisGame` keeps a fresh list from repeating something people just saw. */
  pick(level: number, playedThisGame: string[] = []): string {
    const all = this.prompts[level];
    const used = this.used.get(level) ?? new Set<string>();
    this.used.set(level, used);

    let open = all.filter((prompt) => !used.has(prompt));
    if (open.length === 0) {
      used.clear();
      open = all.filter((prompt) => !playedThisGame.includes(prompt));
      if (open.length === 0) open = all;
    }
    const prompt = open[Math.floor(Math.random() * open.length)];
    used.add(prompt);
    return prompt;
  }
}

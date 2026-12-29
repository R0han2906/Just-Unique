import { useEffect, useRef, useState, type FormEvent, type Ref } from "react";
import { codeLetters, roomCodeFrom } from "../../../shared/code";
import { CODE_LENGTH, NAME_MAX, type Reply } from "../../../shared/types";
import { Avatar } from "../Avatar";
import { codeFromLink, createRoom, joinRoom, session, setNotice, useGame } from "../net";
import { Scanner } from "../Scanner";
import { Button, tileColors } from "../ui";

type Mode = "join" | "create";

const modes: [Mode, string][] = [
  ["join", "Join room"],
  ["create", "Create room"],
];

// The camera needs a secure page (https or localhost). Older browsers can't read the clipboard.
const canScan = Boolean(navigator.mediaDevices?.getUserMedia);
const canPaste = Boolean(navigator.clipboard?.readText);

const field =
  "min-h-14 w-full rounded-2xl border-3 border-ink bg-cream px-4 font-display text-2xl font-bold placeholder:text-lg placeholder:font-semibold placeholder:text-ink/60 focus:bg-white";

export function Home() {
  const { connection, notice } = useGame();
  const [invited] = useState(() => roomCodeFrom(codeFromLink()));
  const [mode, setMode] = useState<Mode>("join");
  const [name, setName] = useState(() => session.get("ju:name") ?? "");
  const [code, setCode] = useState(codeFromLink);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);
  const online = connection === "online";

  // On a computer, put the cursor where typing starts. On a phone that would pop the keyboard over the page.
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches) return;
    if (!nameInput.current?.value) nameInput.current?.focus();
    else if ((codeInput.current?.value.length ?? CODE_LENGTH) < CODE_LENGTH) codeInput.current?.focus();
  }, []);

  async function enter(action: () => Promise<Reply>) {
    const nickname = name.trim();
    if (!nickname) {
      setNotice("Add a nickname first.");
      nameInput.current?.focus();
      return;
    }
    session.set("ju:name", nickname);
    setNotice(null);
    setBusy(true);
    const reply = await action();
    setBusy(false);
    if (!reply.ok) setNotice(reply.message);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!online || busy) return;
    if (mode === "create") return void enter(() => createRoom(name));
    if (code.length < CODE_LENGTH) {
      setNotice("Type the 4-letter room code first.");
      codeInput.current?.focus();
      return;
    }
    void enter(() => joinRoom(name, code));
  }

  function switchMode(next: Mode) {
    setMode(next);
    setNotice(null);
  }

  /** A pasted code or invite link fills the boxes. The Join button stays the confirmation. */
  function pasted(text: string) {
    const found = roomCodeFrom(text);
    if (!found) return setNotice("That doesn’t look like a room code or an invite link.");
    setCode(found);
    setNotice(null);
  }

  async function pasteFromClipboard() {
    try {
      pasted(await navigator.clipboard.readText());
    } catch {
      setNotice("Your browser blocked the clipboard. Tap the code boxes and paste there.");
      codeInput.current?.focus();
    }
  }

  /** Scanning a room's QR is a clear "let me in", so with a nickname ready it joins straight away. */
  function scanned(found: string) {
    setScanning(false);
    setCode(found);
    if (name.trim() && online && !busy) return void enter(() => joinRoom(name, found));
    setNotice(`Found room ${found}. Add a nickname to join.`);
    nameInput.current?.focus();
  }

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-5xl content-center gap-x-14 gap-y-7 px-5 pt-[max(1.75rem,env(safe-area-inset-top))] pb-8 md:grid-cols-[1.05fr_1fr]">
      <section className="flex flex-col gap-5 md:self-end">
        <Wordmark />
        <p className="max-w-md text-lg leading-snug font-semibold text-pretty md:text-xl">
          Everyone answers the same prompt. You score only when{" "}
          <span className="rounded-md bg-white px-1.5 py-0.5 font-extrabold whitespace-nowrap">exactly one</span> friend
          writes what you wrote.
        </p>
      </section>

      <form
        onSubmit={submit}
        className="flex flex-col gap-4 rounded-3xl border-3 border-ink bg-white p-5 shadow-hard-lg md:col-start-2 md:row-span-2 md:row-start-1 md:self-center md:p-7"
      >
        {invited && mode === "join" && code === invited && (
          <p className="-rotate-1 rounded-2xl border-3 border-ink bg-mint px-4 py-2.5 leading-snug font-bold">
            You’re invited to room {invited}. Add a nickname and you’re in.
          </p>
        )}

        <label className="flex flex-col gap-1.5 font-extrabold">
          Your nickname
          <input
            ref={nameInput}
            className={field}
            value={name}
            maxLength={NAME_MAX}
            placeholder="Up to 12 characters"
            autoComplete="nickname"
            autoCapitalize="words"
            enterKeyHint="go"
            onChange={(e) => setName(e.target.value)}
          />
        </label>

        <div
          role="radiogroup"
          aria-label="Join a room or create one"
          className="grid grid-cols-2 gap-1 rounded-2xl border-3 border-ink bg-cream p-1"
        >
          {modes.map(([value, label]) => (
            <label
              key={value}
              className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl px-1 text-center text-[clamp(0.95rem,4.6vw,1.125rem)] leading-tight font-extrabold transition-colors has-checked:bg-ink has-checked:text-white has-focus-visible:outline-4 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
            >
              <input
                type="radio"
                name="mode"
                value={value}
                checked={mode === value}
                onChange={() => switchMode(value)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>

        {mode === "join" ? (
          <div className="flex flex-col gap-3">
            <CodeInput ref={codeInput} value={code} onChange={setCode} onPasted={pasted} />
            {(canScan || canPaste) && (
              <div className="flex flex-wrap gap-3">
                {canScan && (
                  <Button kind="quiet" className="flex-1 basis-32 whitespace-nowrap" onClick={() => setScanning(true)}>
                    <ScanIcon />
                    Scan QR
                  </Button>
                )}
                {canPaste && (
                  <Button kind="quiet" className="flex-1 basis-32 whitespace-nowrap" onClick={pasteFromClipboard}>
                    <PasteIcon />
                    Paste
                  </Button>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="rounded-2xl border-3 border-dashed border-ink bg-cream px-4 py-3 leading-snug font-semibold">
            You’ll be the host. You get a 4-letter code and a QR to share with 3 to 9 friends.
          </p>
        )}

        {notice && (
          <p role="alert" className="rounded-2xl border-3 border-ink bg-peach px-4 py-2.5 leading-snug font-bold">
            {notice}
          </p>
        )}

        {online ? (
          <Button type="submit" disabled={busy}>
            {mode === "create" ? "Create room" : code.length === CODE_LENGTH ? `Join room ${code}` : "Join room"}
          </Button>
        ) : (
          <p
            role="status"
            className="flex min-h-15 items-center justify-center gap-3 rounded-2xl border-3 border-dashed border-ink bg-cream px-4 text-center leading-tight font-bold"
          >
            <Avatar index={0} mood="asleep" className="size-9 animate-bob" />
            {connection === "first" ? "Waking server, up to a minute" : "Reconnecting…"}
          </p>
        )}
      </form>

      <Rules />

      {scanning && <Scanner onCode={scanned} onClose={() => setScanning(false)} />}
    </main>
  );
}

function Wordmark() {
  return (
    <div className="relative">
      <h1 className="font-display text-[clamp(3.75rem,20vw,6.25rem)] leading-[0.85] font-extrabold tracking-tighter">
        <span className="block">Just</span>
        <span className="mt-[0.1em] inline-block -rotate-3 rounded-[0.2em] border-3 border-ink bg-pink px-[0.12em] pt-[0.02em] pb-[0.1em] leading-none shadow-hard-lg">
          Unique
        </span>
      </h1>
      <div aria-hidden="true" className="absolute top-0 right-1 flex">
        <Avatar index={1} mood="happy" look={1} className="size-[clamp(3.25rem,17vw,5.5rem)] animate-from-left" />
        <Avatar index={2} mood="happy" look={-1} className="-ml-2 size-[clamp(3.25rem,17vw,5.5rem)] animate-from-right" />
        <span className="absolute -right-1 -bottom-6 rotate-12 rounded-full border-3 border-ink bg-sun px-2.5 text-xl font-extrabold shadow-hard-sm">
          +3
        </span>
      </div>
    </div>
  );
}

/** Four boxes that behave like one text field, so typing, deleting and pasting all just work. */
function CodeInput({
  ref,
  value,
  onChange,
  onPasted,
}: {
  ref: Ref<HTMLInputElement>;
  value: string;
  onChange: (code: string) => void;
  onPasted: (text: string) => void;
}) {
  const cursor = Math.min(value.length, CODE_LENGTH - 1);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="room-code" className="font-extrabold">
        Room code
      </label>
      <div className="group relative">
        <div aria-hidden="true" className="grid grid-cols-4 gap-2.5">
          {tileColors.map((color, i) => (
            <span
              key={color}
              className={`flex h-18 items-center justify-center rounded-2xl border-3 border-ink pt-1 font-display text-5xl leading-none font-extrabold transition-[translate,box-shadow] duration-100 ${
                value[i] ? `${color} shadow-hard` : "border-dashed bg-cream"
              } ${
                i === cursor
                  ? "group-focus-within:-translate-0.5 group-focus-within:border-solid group-focus-within:shadow-hard-lg group-focus-within:outline-4 group-focus-within:outline-offset-2 group-focus-within:outline-ink"
                  : ""
              }`}
            >
              {value[i] ??
                (i === cursor && (
                  <span className="hidden h-9 w-1 animate-caret rounded-full bg-ink group-focus-within:block" />
                ))}
            </span>
          ))}
        </div>
        <input
          id="room-code"
          ref={ref}
          value={value}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          className="absolute inset-0 size-full cursor-text text-base opacity-0"
          onChange={(e) => {
            // Some phone keyboards insert a copied link without a paste event.
            const raw = e.target.value;
            onChange((raw.length > CODE_LENGTH ? roomCodeFrom(raw) : null) ?? codeLetters(raw));
          }}
          onPaste={(e) => {
            e.preventDefault();
            onPasted(e.clipboardData.getData("text"));
          }}
          onSelect={(e) => {
            // The text is invisible, so keep the cursor at the end where the boxes show it.
            // Selecting everything stays possible, so "select all, then type" replaces the code.
            const input = e.currentTarget;
            const end = input.value.length;
            const atEnd = input.selectionStart === end && input.selectionEnd === end;
            const everything = input.selectionStart === 0 && input.selectionEnd === end;
            if (!atEnd && !everything) input.setSelectionRange(end, end);
          }}
        />
      </div>
    </div>
  );
}

/** The whole scoring rule as a picture: one is 0, two is 3 each, three is 0. */
function Rules() {
  const card =
    "flex flex-col items-center justify-between gap-2 rounded-2xl border-3 border-ink px-1 pt-3 pb-2.5 leading-none";
  const score = "rounded-full border-3 border-ink bg-white px-2 py-1 leading-none whitespace-nowrap";
  return (
    <ul
      aria-label="How scoring works"
      className="grid grid-cols-[1fr_1.25fr_1fr] items-stretch gap-2.5 text-center font-extrabold md:max-w-md md:self-start"
    >
      <li className={`${card} bg-white/70`}>
        <Avatar index={3} mood="think" className="size-10" />
        <span>Alone</span>
        <span className={score}>0</span>
      </li>
      <li className={`${card} -rotate-2 bg-sun shadow-hard`}>
        <span className="flex -space-x-1.5">
          <Avatar index={0} mood="happy" look={1} className="size-11" />
          <Avatar index={6} mood="happy" look={-1} className="size-11" />
        </span>
        <span>A pair</span>
        <span className={score}>+3 each</span>
      </li>
      <li className={`${card} bg-white/70`}>
        <span className="flex -space-x-4">
          <Avatar index={4} className="size-9" />
          <Avatar index={5} className="size-9" />
          <Avatar index={7} className="size-9" />
        </span>
        <span>3 or more</span>
        <span className={score}>0</span>
      </li>
    </ul>
  );
}

function ScanIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <path d="M14 14h3v3M21 14v.01M14 21h.01M18 21h3v-3.5" />
    </svg>
  );
}

function PasteIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-6 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="5" y="5" width="14" height="16" rx="2.5" />
      <path d="M9 5a3 3 0 0 1 6 0v2H9ZM9 12h6M9 16h4" />
    </svg>
  );
}

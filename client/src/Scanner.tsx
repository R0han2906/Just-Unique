import { useEffect, useEffectEvent, useRef, useState } from "react";
import { roomCodeFrom } from "../../shared/code";
import { Button } from "./ui";

const problems: Record<string, string> = {
  NotAllowedError: "The camera is blocked. Allow it in your browser, or type the code instead.",
  NotFoundError: "No camera found on this device. Type the code instead.",
};

/** Reads a room's QR code with the camera. Only the 4-letter code is ever taken from it. */
export function Scanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [wrongQr, setWrongQr] = useState(false);

  /** Returns true when the scan is done. */
  const read = useEffectEvent((text: string): boolean => {
    const code = roomCodeFrom(text);
    if (!code) {
      setWrongQr(true);
      return false;
    }
    // Close first, so focus is back on the page before the caller moves it.
    dialog.current?.close();
    onCode(code);
    return true;
  });

  const fail = useEffectEvent((error: unknown) => {
    const name = error instanceof DOMException ? error.name : "";
    setProblem(problems[name] ?? "The camera didn’t start. Type the code instead.");
  });

  useEffect(() => {
    const box = dialog.current!;
    if (!box.open) box.showModal();
    let camera: MediaStream | undefined;
    let timer: number | undefined;
    let stopped = false;

    const start = async () => {
      const [decoder, stream] = await Promise.all([
        import("jsqr"),
        navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment" } }),
      ]);
      camera = stream;
      const view = video.current;
      if (stopped || !view) return stream.getTracks().forEach((track) => track.stop());
      view.srcObject = stream;
      await view.play();

      const jsQR = decoder.default;
      const canvas = document.createElement("canvas");
      const pen = canvas.getContext("2d", { willReadFrequently: true })!;
      const look = () => {
        if (stopped) return;
        const { videoWidth: width, videoHeight: height } = view;
        if (width && height) {
          // 480 pixels is plenty for a QR code and keeps slow phones smooth.
          const scale = Math.min(1, 480 / Math.max(width, height));
          canvas.width = Math.round(width * scale);
          canvas.height = Math.round(height * scale);
          pen.drawImage(view, 0, 0, canvas.width, canvas.height);
          const pixels = pen.getImageData(0, 0, canvas.width, canvas.height);
          const found = jsQR(pixels.data, pixels.width, pixels.height, { inversionAttempts: "dontInvert" });
          if (found?.data && read(found.data)) return;
        }
        timer = window.setTimeout(look, 160);
      };
      look();
    };

    start().catch((error: unknown) => {
      if (!stopped) fail(error);
    });

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      camera?.getTracks().forEach((track) => track.stop());
      if (box.open) box.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="scan-title"
      className="m-auto w-[min(calc(100vw-2.5rem),24rem)] rounded-3xl border-3 border-ink bg-white p-5 text-ink shadow-hard-lg backdrop:bg-ink/75"
    >
      <div className="flex flex-col gap-4">
        <h2 id="scan-title" className="font-display text-3xl leading-none font-extrabold">
          Scan to join
        </h2>
        {problem ? (
          <p role="alert" className="rounded-2xl border-3 border-ink bg-peach px-4 py-3 leading-snug font-bold">
            {problem}
          </p>
        ) : (
          <>
            <div className="relative aspect-square overflow-hidden rounded-2xl border-3 border-ink bg-ink">
              <video ref={video} muted playsInline aria-label="Camera preview" className="size-full object-cover" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[13%] rounded-2xl border-4 border-dashed border-white"
              />
            </div>
            <p role="status" className="leading-snug font-semibold">
              {wrongQr
                ? "That QR isn’t a Just Unique room. Try the one on the host’s screen."
                : "Point the camera at the QR on the host’s screen."}
            </p>
          </>
        )}
        <Button kind="quiet" onClick={() => dialog.current?.close()}>
          {problem ? "Type the code instead" : "Cancel"}
        </Button>
      </div>
    </dialog>
  );
}

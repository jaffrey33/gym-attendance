"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Result = {
  result: "GRANTED" | "DENIED";
  message: string;
  member: { name: string; photoUrl: string | null } | null;
  plan?: string | null;
  remaining?: string | null;
};
type Found = {
  id: string;
  firstName: string;
  lastName: string;
  memberCode: string;
};

const RESULT_MS = 4000;

async function checkIn(body: { code: string } | { memberId: string }) {
  const res = await fetch("/api/checkins", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.ok) return (await res.json()) as Result;
  const json = await res.json().catch(() => ({}));
  return {
    result: "DENIED",
    member: null,
    message:
      res.status === 401
        ? "The kiosk was signed out. Ask staff to sign in again."
        : (json.error ?? "Check-in failed. Please see the front desk."),
  } satisfies Result;
}

export function Kiosk() {
  const [tab, setTab] = useState<"scan" | "manual">("scan");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);

  const submit = useCallback(
    async (body: { code: string } | { memberId: string }) => {
      setBusy(true);
      setResult(await checkIn(body));
      setBusy(false);
    },
    [],
  );

  // Back to the scan screen after a few seconds.
  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => setResult(null), RESULT_MS);
    return () => clearTimeout(t);
  }, [result]);

  return (
    <main className="relative flex min-h-dvh flex-1 flex-col bg-rubber text-white">
      <header className="flex items-center gap-4 px-6 py-4">
        <Link
          href="/"
          className="text-sm text-white/60 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-plate-yellow"
        >
          Staff app
        </Link>
        <div
          role="tablist"
          aria-label="Check-in method"
          className="ml-auto flex gap-1"
        >
          {(["scan", "manual"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className="rounded-md px-4 py-2 text-white/70 hover:text-white focus-visible:outline-2 focus-visible:outline-plate-yellow aria-selected:bg-white/10 aria-selected:text-white"
            >
              {t === "scan" ? "Scan" : "Find by name"}
            </button>
          ))}
        </div>
      </header>

      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-16">
        {tab === "scan" ? (
          <ScanPanel
            codeRef={codeRef}
            busy={busy}
            paused={!!result}
            onCode={(code) => submit({ code })}
          />
        ) : (
          <ManualPanel
            busy={busy}
            onPick={(memberId) => submit({ memberId })}
          />
        )}
      </div>

      {result && (
        <ResultPanel
          result={result}
          onDismiss={() => {
            setResult(null);
            codeRef.current?.focus();
          }}
        />
      )}
    </main>
  );
}

function ScanPanel({
  codeRef,
  busy,
  paused,
  onCode,
}: {
  codeRef: React.RefObject<HTMLInputElement | null>;
  busy: boolean;
  paused: boolean;
  onCode: (code: string) => void;
}) {
  const [camera, setCamera] = useState(false);

  // A USB or handheld scanner types the code and presses Enter, so keep the field focused.
  useEffect(() => {
    if (camera) return;
    const refocus = () => setTimeout(() => codeRef.current?.focus(), 0);
    const field = codeRef.current;
    field?.focus();
    field?.addEventListener("blur", refocus);
    return () => field?.removeEventListener("blur", refocus);
  }, [camera, codeRef]);

  return (
    <div className="grid w-full max-w-xl justify-items-center gap-8 text-center">
      <h1 className="text-6xl font-semibold sm:text-7xl">Scan your QR code</h1>
      <p className="text-xl text-white/70">
        Hold your member card under the scanner.
      </p>
      <form
        className="grid w-full gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const field = codeRef.current!;
          if (field.value.trim()) onCode(field.value);
          field.value = "";
        }}
      >
        <label htmlFor="kiosk-code" className="text-sm text-white/60">
          Member code
        </label>
        <Input
          id="kiosk-code"
          ref={codeRef}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          readOnly={busy} // not disabled: disabling would drop focus and the scanner's next keystrokes
          className="member-code h-14 border-white/20 bg-white/10 text-center text-2xl text-white focus-visible:border-plate-yellow focus-visible:ring-plate-yellow/40"
        />
      </form>
      {camera ? (
        <CameraScanner
          paused={paused}
          onCode={onCode}
          onClose={() => setCamera(false)}
        />
      ) : (
        <Button
          variant="outline"
          size="lg"
          className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
          onClick={() => setCamera(true)}
        >
          Use camera
        </Button>
      )}
    </div>
  );
}

type Detector = {
  detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
};

async function makeDetector(): Promise<Detector> {
  const Native = (
    globalThis as {
      BarcodeDetector?: {
        new (o: object): Detector;
        getSupportedFormats(): Promise<string[]>;
      };
    }
  ).BarcodeDetector;
  if (Native && (await Native.getSupportedFormats()).includes("qr_code"))
    return new Native({ formats: ["qr_code"] });
  // No built-in reader (e.g. Chrome on Windows): ZXing WebAssembly, served from our own /public.
  const { BarcodeDetector, prepareZXingModule } =
    await import("barcode-detector/ponyfill");
  prepareZXingModule({
    overrides: {
      locateFile: (path: string, prefix: string) =>
        path.endsWith(".wasm") ? `/${path}` : prefix + path,
    },
  });
  return new BarcodeDetector({ formats: ["qr_code"] });
}

function CameraScanner({
  paused,
  onCode,
  onClose,
}: {
  paused: boolean;
  onCode: (code: string) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const pausedRef = useRef(paused);
  const onCodeRef = useRef(onCode);
  useEffect(() => {
    pausedRef.current = paused;
    onCodeRef.current = onCode;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stopped = false;
    let lastCode = "";
    let lastAt = 0;

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user" },
        });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        const detector = await makeDetector();
        while (!stopped) {
          if (!pausedRef.current && video.readyState >= 2) {
            const [hit] = await detector.detect(video).catch(() => []);
            // The same card held up for a few seconds should count once.
            if (
              hit &&
              (hit.rawValue !== lastCode ||
                Date.now() - lastAt > RESULT_MS + 1000)
            ) {
              lastCode = hit.rawValue;
              lastAt = Date.now();
              onCodeRef.current(hit.rawValue);
            }
          }
          await new Promise((r) => setTimeout(r, 200));
        }
      } catch {
        setError(
          "The camera isn't available. Use the scanner or type the code.",
        );
      }
    })();

    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="grid w-full justify-items-center gap-3">
      {error ? (
        <p role="alert" className="text-lg text-plate-yellow">
          {error}
        </p>
      ) : (
        <video
          ref={videoRef}
          muted
          playsInline
          aria-label="Camera preview"
          className="aspect-video w-full max-w-md -scale-x-100 rounded-lg bg-black object-cover"
        />
      )}
      <Button
        variant="outline"
        className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
        onClick={onClose}
      >
        Stop camera
      </Button>
    </div>
  );
}

function ManualPanel({
  busy,
  onPick,
}: {
  busy: boolean;
  onPick: (memberId: string) => void;
}) {
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      const res = await fetch(`/api/members?${new URLSearchParams({ q })}`, {
        signal: ctrl.signal,
      }).catch(() => null);
      if (res?.ok) setFound((await res.json()).members);
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  const results = q.trim().length < 2 ? null : found;

  return (
    <div className="grid w-full max-w-xl gap-6">
      <h1 className="text-center text-6xl font-semibold">Find a member</h1>
      <Input
        type="search"
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Name, phone or code"
        aria-label="Search members"
        className="h-14 border-white/20 bg-white/10 text-xl text-white placeholder:text-white/50 focus-visible:border-plate-yellow focus-visible:ring-plate-yellow/40"
      />
      {results && (
        <ul aria-label="Matching members" className="grid gap-2">
          {results.map((m) => (
            <li key={m.id}>
              <button
                disabled={busy}
                onClick={() => onPick(m.id)}
                aria-label={`Check in ${m.firstName} ${m.lastName}`}
                className="flex w-full items-center justify-between rounded-lg bg-white/5 px-5 py-4 text-left hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-plate-yellow"
              >
                <span className="font-heading text-2xl font-semibold">
                  {m.firstName} {m.lastName}
                </span>
                <span className="member-code text-white/60">
                  {m.memberCode}
                </span>
              </button>
            </li>
          ))}
          {results.length === 0 && (
            <li className="text-center text-white/60">
              No members match. Check the spelling or ask at the front desk.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function ResultPanel({
  result,
  onDismiss,
}: {
  result: Result;
  onDismiss: () => void;
}) {
  const granted = result.result === "GRANTED";
  return (
    <div
      role="status"
      aria-live="assertive"
      onClick={onDismiss}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 px-6 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 ${
        granted ? "bg-plate-green" : "bg-plate-red"
      }`}
    >
      {result.member?.photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
        <img
          src={result.member.photoUrl}
          alt=""
          className="size-40 rounded-lg border-4 border-white/80 object-cover"
        />
      )}
      <p className="font-heading text-5xl font-bold sm:text-6xl">
        {granted ? "Checked in" : "Not checked in"}
      </p>
      {result.member && (
        <p className="font-heading text-4xl font-semibold sm:text-5xl">
          {result.member.name}
        </p>
      )}
      <p className="max-w-2xl text-2xl">
        {granted
          ? [result.plan, result.remaining].filter(Boolean).join(", ")
          : result.message}
      </p>
      <p className="text-white/80">Tap anywhere to continue</p>
    </div>
  );
}

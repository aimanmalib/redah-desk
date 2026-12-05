"use client";

import { Mic, Square } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type RefObject,
  type SetStateAction,
} from "react";
import { audio_extensions, max_seconds } from "../../config/voice.json";
import samples from "../../data/fixtures/voice/expected.json";
import { useLocale } from "../locale-provider";
import { Button } from "../ui/button";
import { voiceForm } from "./voice-upload";

function recordingType() {
  return Object.keys(audio_extensions).find((type) =>
    MediaRecorder.isTypeSupported(type),
  );
}

function supportsRecording() {
  return Boolean(
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    window.MediaRecorder &&
    recordingType(),
  );
}

function subscribeToSupport() {
  return () => {};
}

type Phase = "idle" | "requesting" | "recording" | "sending";

function discardRecording(recorder: RefObject<MediaRecorder | null>) {
  const active = recorder.current;
  if (!active) return;
  active.onstop = null;
  active.onerror = null;
  active.stream.getTracks().forEach((track) => track.stop());
}

function useMicrophone(recorder: RefObject<MediaRecorder | null>) {
  const [blocked, setBlocked] = useState("");
  const supported = useSyncExternalStore(
    subscribeToSupport,
    supportsRecording,
    () => false,
  );

  const mounted = useRef(false);

  useEffect(() => {
    let disposed = false;
    mounted.current = true;
    let permission: PermissionStatus | undefined;
    const onPermissionChange = () => {
      setBlocked(permission?.state === "denied" ? "voice.denied" : "");
    };
    void navigator.permissions
      ?.query({ name: "microphone" })
      .then((status) => {
        if (disposed) return;
        permission = status;
        onPermissionChange();
        permission.addEventListener("change", onPermissionChange);
      })
      .catch(() => undefined);
    return () => {
      permission?.removeEventListener("change", onPermissionChange);
      disposed = true;
      mounted.current = false;
      discardRecording(recorder);
    };
  }, [recorder]);

  return {
    mounted,
    setBlocked,
    reason: blocked || (!supported ? "voice.unsupported" : ""),
  };
}

function useTimer(phase: Phase, recorder: RefObject<MediaRecorder | null>) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (phase !== "recording") return;
    const start = performance.now();
    const interval = window.setInterval(() => {
      setSeconds(
        Math.min(max_seconds, Math.floor((performance.now() - start) / 1000)),
      );
    }, 250);
    const limit = window.setTimeout(
      () => stopRecording(recorder.current),
      max_seconds * 1000,
    );
    return () => {
      window.clearTimeout(limit);
      window.clearInterval(interval);
    };
  }, [phase, recorder]);

  return { seconds, resetTimer: () => setSeconds(0) };
}

function stopRecording(recorder: MediaRecorder | null) {
  if (recorder?.state === "recording") recorder.stop();
}

function recordNote(
  stream: MediaStream,
  callbacks: { stopped: (audio: Blob) => void; failed: () => void },
) {
  const active = new MediaRecorder(stream, { mimeType: recordingType() });
  const chunks: Blob[] = [];
  const release = () => stream.getTracks().forEach((track) => track.stop());
  active.ondataavailable = ({ data }) => {
    if (data.size) chunks.push(data);
  };
  active.onerror = () => {
    active.onstop = null;
    release();
    callbacks.failed();
  };
  active.onstop = () => {
    release();
    callbacks.stopped(
      new Blob(chunks, { type: active.mimeType || chunks[0]?.type }),
    );
  };
  active.start();
  return active;
}

function useVoiceUpload(
  endpoint: string,
  setPhase: Dispatch<SetStateAction<Phase>>,
  setError: Dispatch<SetStateAction<string>>,
) {
  const router = useRouter();
  async function upload(getAudio: () => Promise<Blob>) {
    setPhase("sending");
    setError("");
    try {
      const form = voiceForm(await getAudio());
      if (!form) throw new Error();
      const response = await fetch(endpoint, { method: "POST", body: form });
      if (!response.ok) throw new Error();
      router.refresh();
    } catch {
      setError("voice.send_error");
    } finally {
      setPhase("idle");
    }
  }

  function sendSample(sample: string) {
    void upload(async () => {
      const response = await fetch(
        `${endpoint}?sample=${encodeURIComponent(sample)}`,
      );
      if (!response.ok) throw new Error();
      return response.blob();
    });
  }

  return { upload, sendSample };
}

function useVoiceReply(orderId: string) {
  const endpoint = `/api/chat/${encodeURIComponent(orderId)}/voice`;
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const { mounted, setBlocked, reason } = useMicrophone(recorder);
  const { seconds, resetTimer } = useTimer(phase, recorder);

  const { upload, sendSample } = useVoiceUpload(endpoint, setPhase, setError);

  async function start() {
    setPhase("requesting");
    setError("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const active = recordNote(stream, {
        stopped: (audio) => {
          recorder.current = null;
          void upload(async () => audio);
        },
        failed: () => {
          recorder.current = null;
          setError("voice.record_error");
          setPhase("idle");
        },
      });
      recorder.current = active;
      resetTimer();
      setPhase("recording");
    } catch (cause) {
      stream?.getTracks().forEach((track) => track.stop());
      if (cause instanceof DOMException && cause.name === "NotAllowedError") {
        setBlocked("voice.denied");
      } else {
        setError("voice.record_error");
      }
      setPhase("idle");
    }
  }

  return {
    phase,
    reason,
    seconds,
    error,
    start,
    stop: () => stopRecording(recorder.current),
    sendSample,
  };
}

function RecordButton({
  phase,
  reason,
  seconds,
  start,
  stop,
}: {
  phase: Phase;
  reason: string;
  seconds: number;
  start: () => void;
  stop: () => void;
}) {
  const { t } = useLocale();
  const recording = phase === "recording";
  const label = t(recording ? "voice.stop" : "voice.record");
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={label}
        title={label}
        disabled={Boolean(reason) || (phase !== "idle" && !recording)}
        onClick={recording ? stop : start}
      >
        {recording ? <Square /> : <Mic />}
      </Button>
      {recording && (
        <span role="timer" aria-label={t("voice.timer")}>
          {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
      )}
    </div>
  );
}

function SampleMenu({
  disabled,
  onSelect,
}: {
  disabled: boolean;
  onSelect: (sample: string) => void;
}) {
  const { t } = useLocale();
  return (
    <select
      aria-label={t("voice.sample")}
      className="rounded-lg border border-border bg-background p-2 text-sm text-foreground"
      style={{ gridColumn: "1 / -1", width: "100%", minWidth: 0 }}
      value=""
      disabled={disabled}
      onChange={(event) => {
        if (event.target.value) onSelect(event.target.value);
      }}
    >
      <option value="">{t("voice.sample")}</option>
      {Object.values(samples).map(({ transcript, sha256 }, index) => (
        <option key={sha256} value={index}>
          “{transcript.split(/\s+/).slice(0, 6).join(" ")}…”
        </option>
      ))}
    </select>
  );
}

export function VoiceReply({ orderId }: { orderId: string }) {
  const { t } = useLocale();
  const { phase, reason, seconds, error, start, stop, sendSample } =
    useVoiceReply(orderId);
  return (
    <>
      <RecordButton {...{ phase, reason, seconds, start, stop }} />
      {phase === "sending" && (
        <span style={{ gridColumn: "1 / -1" }} role="status">
          {t("voice.sending")}
        </span>
      )}
      {reason && (
        <span className="text-sm" style={{ gridColumn: "1 / -1" }}>
          {t(reason)}
        </span>
      )}
      <SampleMenu disabled={phase !== "idle"} onSelect={sendSample} />
      {error && (
        <p
          role="alert"
          className="text-destructive"
          style={{ gridColumn: "1 / -1" }}
        >
          {t(error)}
        </p>
      )}
    </>
  );
}

import config from "../../config/call.json";
import { CallAudio, delay } from "./audio";

interface CallEvents {
  connected(): void;
  slow(waiting: boolean): void;
  caption(side: "agent" | "heard", text: string): void;
  decision(say: string): void;
  micUnavailable(): void;
  ended(unavailable: boolean): void;
}

interface RealtimeEvent {
  type: string;
  transcript?: string;
  name?: string;
  call_id?: string;
  arguments?: string;
  response?: { id: string };
  error?: { code: string };
}

export class RealtimeCall {
  private readonly audio = new CallAudio();
  private readonly peer = new RTCPeerConnection();
  private readonly channel = this.peer.createDataChannel("oai-events");
  private readonly abort = new AbortController();
  private readonly tools = new Set<string>();
  private timeout?: ReturnType<typeof setTimeout>;
  private firstCaptionTimeout?: ReturnType<typeof setTimeout>;
  private hangup?: ReturnType<typeof setTimeout>;
  private heard = "";
  private spoken = false;
  private processing = false;
  private finished = false;
  private finishingResponse?: string;
  private captureStarted?: number;
  private capturing = false;
  private releasing = false;
  private sampling = false;

  constructor(
    private readonly endpoint: string,
    private readonly query: string,
    private readonly events: CallEvents,
  ) {}

  async start(player: HTMLAudioElement) {
    try {
      this.firstCaptionTimeout = setTimeout(
        () => this.events.slow(true),
        config.connect_ms,
      );
      const resume = this.audio.context.resume();
      this.peer.ontrack = ({ track }) => {
        player.srcObject = new MediaStream([track]);
        void player.play().catch(() => undefined);
      };
      void player.play().catch(() => undefined);
      this.peer.addTrack(
        this.audio.destination.stream.getAudioTracks()[0],
        this.audio.destination.stream,
      );
      this.channel.onopen = () => {
        this.events.connected();
        this.send({ type: "response.create" });
        if (config.turn === "server_vad") void this.enableMic();
      };
      this.channel.onmessage = ({ data }) => {
        void this.receive(JSON.parse(String(data)) as RealtimeEvent).catch(() =>
          this.end(true),
        );
      };
      this.channel.onclose = () => this.end(true);
      this.peer.onconnectionstatechange = () => {
        if (this.peer.connectionState === "failed") this.end(true);
      };
      this.timeout = setTimeout(
        () => this.end(!this.spoken),
        config.max_seconds * 1000,
      );
      await resume;
      await this.connect();
    } catch {
      this.end(true);
    }
  }

  private async connect() {
    const { signal } = this.abort;
    const secret = await fetch(`${this.endpoint}/session${this.query}`, {
      method: "POST",
      signal,
    });
    if (!secret.ok) throw new Error("Session unavailable");
    const { value } = (await secret.json()) as { value: string };
    const offer = await this.peer.createOffer();
    await this.peer.setLocalDescription(offer);
    const response = await fetch(config.calls_url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${value}`,
        "Content-Type": "application/sdp",
      },
      body: offer.sdp,
      signal,
    });
    if (response.status !== 201) throw new Error("Connection unavailable");
    await this.peer.setRemoteDescription({
      type: "answer",
      sdp: await response.text(),
    });
  }

  private send(event: Record<string, unknown>) {
    if (this.channel.readyState === "open")
      this.channel.send(JSON.stringify(event));
  }

  private async receive(event: RealtimeEvent) {
    switch (event.type) {
      case "response.output_audio_transcript.done":
        if (!event.transcript?.trim()) break;
        if (!this.spoken) {
          this.spoken = true;
          clearTimeout(this.firstCaptionTimeout);
          this.events.slow(false);
        }
        this.events.caption("agent", event.transcript);
        break;
      case "conversation.item.input_audio_transcription.completed":
        this.heard = event.transcript?.trim() ?? "";
        this.events.caption("heard", this.heard);
        break;
      case "input_audio_buffer.speech_started":
        if (!this.sampling && config.turn === "server_vad") this.clearHeard();
        break;
      case "response.function_call_arguments.done":
        if (event.name === "record_answer" && event.call_id)
          await this.answer(event.call_id, event.arguments);
        break;
      case "response.created":
        if (this.finished && !this.finishingResponse)
          this.finishingResponse = event.response?.id;
        break;
      case "response.done":
        if (
          this.finishingResponse &&
          this.finishingResponse === event.response?.id
        ) {
          this.hangup ??= setTimeout(() => this.end(false), config.hangup_ms);
        }
        break;
      case "error":
        if (
          !this.spoken ||
          event.error?.code !== "input_audio_buffer_commit_empty"
        )
          this.end(true);
        break;
    }
  }

  private async answer(callId: string, args?: string) {
    if (this.finished || this.processing || this.tools.has(callId)) return;
    this.tools.add(callId);
    this.processing = true;
    const { answer } = JSON.parse(args ?? "{}") as { answer?: string };
    const started = performance.now();
    while (
      !this.heard &&
      performance.now() - started < config.transcript_wait_ms &&
      !this.abort.signal.aborted
    ) {
      await delay(25);
    }
    if (this.abort.signal.aborted) return;
    if (!this.heard && answer) this.events.caption("heard", answer);
    const response = await fetch(`${this.endpoint}/answer${this.query}`, {
      method: "POST",
      body: JSON.stringify({ heard: this.heard, answer }),
      headers: { "Content-Type": "application/json" },
      signal: this.abort.signal,
    });
    if (!response.ok) throw new Error("Answer unavailable");
    const { say, done } = (await response.json()) as {
      say: string;
      done: boolean;
    };
    this.send({
      type: "conversation.item.create",
      item: {
        type: "function_call_output",
        call_id: callId,
        output: JSON.stringify({ say }),
      },
    });
    this.finished = done;
    this.processing = false;
    if (done) this.events.decision(say);
    this.send({ type: "response.create" });
  }

  private clearHeard() {
    this.heard = "";
    this.events.caption("heard", "");
  }

  private commit() {
    this.send({ type: "input_audio_buffer.commit" });
    this.send({ type: "response.create" });
  }

  private async enableMic() {
    try {
      await this.audio.mic(true);
      return true;
    } catch {
      this.events.micUnavailable();
      return false;
    }
  }

  async press() {
    if (this.finished || this.processing || this.capturing || this.sampling)
      return;
    this.capturing = true;
    this.clearHeard();
    this.captureStarted = undefined;
    if (await this.enableMic()) {
      if (this.capturing) this.captureStarted = performance.now();
    }
  }

  async release() {
    if (!this.capturing || this.releasing) return;
    this.releasing = true;
    const duration =
      this.captureStarted === undefined
        ? 0
        : performance.now() - this.captureStarted;
    if (duration >= config.minimum_press_ms) await delay(config.release_ms);
    await this.audio.mic(false);
    if (duration >= config.minimum_press_ms) this.commit();
    else this.send({ type: "input_audio_buffer.clear" });
    this.capturing = false;
    this.releasing = false;
  }

  async sample(name: string) {
    if (this.finished || this.processing || this.capturing || this.sampling)
      return;
    this.sampling = true;
    this.clearHeard();
    try {
      await this.audio.sample(name, this.abort.signal);
      this.commit();
    } catch {
      this.end(true);
    } finally {
      this.sampling = false;
    }
  }

  end(unavailable: boolean, notify = true) {
    if (this.abort.signal.aborted) return;
    this.abort.abort();
    clearTimeout(this.timeout);
    clearTimeout(this.firstCaptionTimeout);
    clearTimeout(this.hangup);
    this.channel.close();
    this.peer.close();
    this.audio.close();
    if (notify) this.events.ended(unavailable);
  }
}

import config from "../../config/call.json";

export class CallAudio {
  readonly context = new AudioContext();
  readonly destination = this.context.createMediaStreamDestination();
  private readonly gain = this.context.createGain();
  private microphone?: Promise<void>;
  private stream?: MediaStream;
  private closed = false;

  constructor() {
    this.gain.gain.value = 0;
    this.gain.connect(this.destination);
  }

  async mic(enabled: boolean) {
    this.gain.gain.value = Number(enabled);
    if (!enabled) return;
    this.microphone ??= this.loadMicrophone();
    await this.microphone;
  }

  private async loadMicrophone() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (this.closed) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    this.stream = stream;
    this.context.createMediaStreamSource(stream).connect(this.gain);
  }

  async sample(name: string, signal: AbortSignal) {
    const response = await fetch(
      `/api/call/sample/${encodeURIComponent(name)}`,
      { signal },
    );
    if (!response.ok) throw new Error("Sample unavailable");
    const buffer = await this.context.decodeAudioData(
      await response.arrayBuffer(),
    );
    signal.throwIfAborted();
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(this.destination);
    await new Promise<void>((resolve) => {
      const stop = () => source.stop();
      source.onended = () => {
        signal.removeEventListener("abort", stop);
        source.disconnect();
        resolve();
      };
      signal.addEventListener("abort", stop, { once: true });
      source.start();
    });
    await delay(config.sample_commit_ms);
  }

  close() {
    this.closed = true;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.destination.stream.getTracks().forEach((track) => track.stop());
    void this.context.close().catch(() => undefined);
  }
}

export function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

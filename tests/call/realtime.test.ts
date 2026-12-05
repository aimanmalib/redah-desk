import { afterEach, expect, it, vi } from "vitest";
import { RealtimeCall } from "../../src/call/realtime";

vi.mock("../../src/call/audio", () => ({
  CallAudio: class {
    context = { resume: vi.fn() };
    destination = { stream: { getAudioTracks: () => [{}] } };
    close = vi.fn();
  },
}));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function fakeCall() {
  vi.useFakeTimers();
  const channel = {
    readyState: "open",
    send: vi.fn(),
    close: vi.fn(),
    onopen: () => {},
    onmessage: vi.fn<(event: { data: string }) => void>(),
  };
  vi.stubGlobal(
    "RTCPeerConnection",
    class {
      createDataChannel = () => channel;
      addTrack = vi.fn();
      createOffer = () => ({ sdp: "offer" });
      setLocalDescription = vi.fn();
      setRemoteDescription = vi.fn();
      close = vi.fn();
    },
  );
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ value: "fake" }))
      .mockResolvedValueOnce(new Response("answer", { status: 201 })),
  );
  const events = {
    connected: vi.fn(),
    slow: vi.fn(),
    caption: vi.fn(),
    decision: vi.fn(),
    micUnavailable: vi.fn(),
    ended: vi.fn(),
  };
  const call = new RealtimeCall("/api/call/test", "?lang=en", events);
  const start = () =>
    call.start({
      play: vi.fn().mockResolvedValue(undefined),
    } as unknown as HTMLAudioElement);
  const caption = (transcript: string) =>
    channel.onmessage({
      data: JSON.stringify({
        type: "response.output_audio_transcript.done",
        transcript,
      }),
    });
  return { call, events, channel, start, caption };
}

it("flags the call at ten seconds and keeps trying through a late first caption", async () => {
  const { call, events, channel, start, caption } = fakeCall();
  await start();
  await vi.advanceTimersByTimeAsync(9999);
  expect(events.slow).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(events.slow).toHaveBeenCalledExactlyOnceWith(true);
  expect(events.ended).not.toHaveBeenCalled();
  expect(channel.close).not.toHaveBeenCalled();

  await vi.advanceTimersByTimeAsync(15000);
  channel.onopen();
  expect(channel.send).toHaveBeenCalledWith(
    JSON.stringify({ type: "response.create" }),
  );
  caption(" ");
  expect(events.slow).toHaveBeenCalledTimes(1);
  caption("Hello");
  expect(events.slow).toHaveBeenLastCalledWith(false);
  expect(events.caption).toHaveBeenLastCalledWith("agent", "Hello");
  call.end(false);
});

it("cancels the warning when a caption arrives early or the caller leaves", async () => {
  for (const exitEarly of [false, true]) {
    const { call, events, channel, start, caption } = fakeCall();
    await start();
    channel.onopen();
    await vi.advanceTimersByTimeAsync(500);
    if (exitEarly) call.end(false, false);
    else caption("Hello");
    await vi.advanceTimersByTimeAsync(10000);
    expect(events.slow).not.toHaveBeenCalledWith(true);
    call.end(false);
  }
});

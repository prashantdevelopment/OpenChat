import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLocalMedia } from "../src/calls/localMedia.js";

// A phone with two cameras that, like real ones, gives out one at a time.
let log, open, broken, page;
class Track {
  constructor(kind, facingMode) {
    Object.assign(this, { kind, facingMode, readyState: "live", muted: false, enabled: true, onended: null });
  }
  getSettings() {
    return { facingMode: this.facingMode, deviceId: this.facingMode };
  }
  stop() {
    if (this.readyState === "ended") return;
    this.readyState = "ended";
    open.delete(this);
    log.push(`stop ${this.facingMode ?? this.kind}`);
  }
  lose() {
    this.readyState = "ended";
    open.delete(this);
    this.onended?.();
  }
}
class Stream {
  constructor(tracks = []) {
    this.tracks = tracks;
  }
  getTracks = () => this.tracks;
  getAudioTracks = () => this.tracks.filter((t) => t.kind === "audio");
  getVideoTracks = () => this.tracks.filter((t) => t.kind === "video");
}
const getUserMedia = async ({ audio, video }) => {
  await Promise.resolve();
  const tracks = [];
  if (audio) tracks.push(new Track("audio"));
  if (video) {
    const wish = video.facingMode?.exact ?? video.facingMode ?? video.deviceId?.exact;
    if (broken.has(wish)) throw new DOMException("no", "NotReadableError");
    if ([...open].some((t) => t.kind === "video")) throw new DOMException("in use", "NotReadableError");
    log.push(`open ${wish}`);
    tracks.push(new Track("video", wish));
  }
  tracks.forEach((t) => open.add(t));
  return new Stream(tracks);
};
const setVisible = (state) => {
  page.visibilityState = state;
  page.dispatchEvent(new Event("visibilitychange"));
};
const start = async (video = true) => {
  const sent = [];
  const problems = [];
  let state;
  const media = createLocalMedia({ onTrack: (t) => sent.push(t), onChange: (s) => (state = s), onProblem: (p) => problems.push(p) });
  await media.open({ video });
  return { media, sent, problems, state: () => state };
};

beforeEach(() => {
  vi.useFakeTimers();
  log = [];
  open = new Set();
  broken = new Set();
  page = Object.assign(new EventTarget(), {
    visibilityState: "visible",
    createElement: () => ({ getContext: () => ({ fillRect() {} }), captureStream: () => new Stream([new Track("video", "black")]) }),
  });
  vi.stubGlobal("document", page);
  vi.stubGlobal("MediaStream", Stream);
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia, enumerateDevices: async () => [{ kind: "videoinput", deviceId: "user" }, { kind: "videoinput", deviceId: "environment" }] },
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("switching the camera", () => {
  it("closes the old camera before it opens the other, and only the front one is mirrored", async () => {
    const { media, sent, state } = await start();
    expect(state()).toMatchObject({ mirrored: true, canSwitchCamera: true, cameraOff: false });
    await media.switchCamera();
    expect(log).toEqual(["open user", "stop user", "open environment"]);
    expect(sent.at(-1).facingMode).toBe("environment");
    expect(state().mirrored).toBe(false);
    await media.switchCamera();
    expect(sent.at(-1).facingMode).toBe("user");
    expect(state().mirrored).toBe(true);
  });
  it("comes back to the first camera when the other doesn't open", async () => {
    const { media, sent, problems, state } = await start();
    broken.add("environment");
    await media.switchCamera();
    expect(problems).toEqual(["switch"]);
    expect(sent.at(-1)).toMatchObject({ facingMode: "user", readyState: "live" });
    expect(state()).toMatchObject({ cameraOff: false, mirrored: true });
  });
  it("two quick taps go one after the other and never open two cameras", async () => {
    const { media, sent, problems } = await start();
    await Promise.all([media.switchCamera(), media.switchCamera()]);
    expect(problems).toEqual([]);
    expect(sent.at(-1).facingMode).toBe("user");
    expect([...open].filter((t) => t.kind === "video")).toHaveLength(1);
  });
});

describe("the camera on and off", () => {
  it("off really stops it and sends black; on opens the same side again", async () => {
    const { media, sent, state } = await start();
    await media.switchCamera();
    await media.toggleCamera();
    expect(sent.at(-1).facingMode).toBe("black");
    expect(state()).toMatchObject({ cameraOff: true, localStream: null });
    expect([...open].some((t) => t.kind === "video")).toBe(false);
    await media.toggleCamera();
    expect(sent.at(-1).facingMode).toBe("environment");
  });
  it("without a camera the call goes on with sound", async () => {
    broken.add("user");
    const { media, problems, state } = await start();
    expect(problems).toEqual(["camera"]);
    expect(state().cameraOff).toBe(true);
    expect(media.tracks().audio.readyState).toBe("live");
  });
  it("hanging up while the camera opens leaves nothing on", async () => {
    const { media } = await start(false);
    const turningOn = media.toggleCamera();
    media.close();
    await turningOn;
    expect(open.size).toBe(0);
  });
});

describe("the app in the background", () => {
  it("a camera and microphone lost there are opened again on the way back, still muted", async () => {
    const { media, sent, problems, state } = await start();
    media.setMuted(true);
    const { audio, video } = media.tracks();
    setVisible("hidden");
    video.lose();
    audio.lose();
    await vi.runAllTimersAsync();
    expect(problems).toEqual([]);
    setVisible("visible");
    await vi.runAllTimersAsync();
    expect(state().cameraOff).toBe(false);
    expect(media.tracks().video).toMatchObject({ facingMode: "user", readyState: "live" });
    expect(media.tracks().audio).toMatchObject({ readyState: "live", enabled: false });
    expect(sent).toContain(media.tracks().audio);
    expect(problems).toEqual([]);
  });
  it("what only paused and woke up by itself is left alone", async () => {
    const { media } = await start();
    const before = media.tracks().video;
    before.muted = true;
    setVisible("hidden");
    setVisible("visible");
    before.muted = false;
    await vi.runAllTimersAsync();
    expect(media.tracks().video).toBe(before);
  });
  it("a camera I turned off stays off", async () => {
    const { media, state } = await start();
    await media.toggleCamera();
    setVisible("hidden");
    setVisible("visible");
    await vi.runAllTimersAsync();
    expect(state().cameraOff).toBe(true);
  });
});

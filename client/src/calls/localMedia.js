// My side of a call: microphone, camera (front and back) and screen. Used by
// 1:1 calls and group calls alike.
//
// Phones give a page one camera at a time, so the old one is always stopped
// before the next is opened; if the next doesn't open, the old one comes back.
// Camera off really stops the camera (its light goes out). Meanwhile a black
// picture is sent, so there is always a video track to swap (replaceTrack) and
// the call never has to be set up again, also when a voice call turns into a
// video call.
//
// In the background a phone may take the camera or the microphone away (iPhones
// do, and so does an incoming phone call). The call goes on; back on screen,
// whatever was lost is opened again.

// Six people send to each other directly: a smaller picture for group calls.
const SIZES = {
  person: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
  group: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } },
};

export const canShareScreen = () => typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getDisplayMedia);

const makeBlackTrack = () => {
  try {
    const canvas = Object.assign(document.createElement("canvas"), { width: 320, height: 240 });
    const context = canvas.getContext("2d");
    const [track] = canvas.captureStream(1).getVideoTracks();
    context.fillRect(0, 0, canvas.width, canvas.height);
    return track ?? null;
  } catch {
    return null; // very old browser: such a call can't add video later
  }
};

// How long a camera or microphone may stay silent after coming back.
const WAKE_UP_MS = 1000;
const isHidden = () => document.visibilityState === "hidden";

// onTrack(track): the video or audio to send changed (put it into every connection).
// onChange({ cameraOff, sharing, mirrored, canSwitchCamera, localStream }):
//   for the screen. localStream: what I send, or null while that's nothing.
// onProblem(kind): "camera" didn't open, "switch" didn't work, "screen" didn't
//   share, "camera-lost" (unplugged, or taken by another app).
export const createLocalMedia = ({ size = "person", onTrack, onChange, onProblem }) => {
  const outgoing = new MediaStream(); // only groups my tracks for the others
  let audio = null;
  let camera = null;
  let screen = null;
  let black = null;
  let facing = "user"; // or "environment", the back camera
  let cameraCount = 0;
  let ready = false; // opened: the buttons do nothing before
  let closed = false;
  let muted = false;
  let cameraLost = false; // in the background: opened again on the way back
  let queue = Promise.resolve(); // one change at a time: a double tap can't open two cameras

  const current = () => screen ?? camera ?? black;
  const report = () => {
    if (closed) return;
    const shown = screen ?? camera;
    onChange({
      cameraOff: !camera,
      sharing: Boolean(screen),
      // Like a mirror, but only the camera that looks at me.
      mirrored: !screen && facing === "user",
      canSwitchCamera: Boolean(camera) && !screen && cameraCount > 1,
      localStream: shown ? new MediaStream([shown]) : null,
    });
  };
  const publish = async () => {
    if (closed) return;
    black ??= makeBlackTrack();
    await onTrack(current());
    report();
  };
  const stop = (track) => {
    if (!track) return;
    track.onended = null;
    track.stop();
  };

  const takeCamera = async (track) => {
    camera = track;
    camera.contentHint = "motion";
    const seen = track.getSettings?.().facingMode;
    if (seen === "user" || seen === "environment") facing = seen;
    camera.onended = () => {
      if (camera !== track) return;
      camera = null;
      if (isHidden()) cameraLost = true;
      else onProblem("camera-lost");
      publish();
    };
    const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
    cameraCount = devices.filter((device) => device.kind === "videoinput").length;
  };
  const openTrack = async (constraints) => {
    const [track] = (await navigator.mediaDevices.getUserMedia(constraints)).getTracks();
    if (closed) {
      stop(track);
      throw new DOMException("The call is over", "AbortError");
    }
    return track;
  };
  const askFor = (constraints) => openTrack({ video: { ...SIZES[size], ...constraints } });

  const takeAudio = (track) => {
    audio = track;
    audio.enabled = !muted;
    // Unplugged, or taken away: the next microphone (in the background: later).
    audio.onended = () => !isHidden() && restoreAudio();
  };

  const run = (change) => {
    queue = queue.then(() => (ready && !closed ? change() : undefined)).catch((error) => {
      if (error?.name !== "AbortError") console.error("Call media:", error);
    });
    return queue;
  };

  const restoreAudio = () =>
    run(async () => {
      if (audio.readyState !== "ended" && !audio.muted) return;
      stop(audio); // phones give out one microphone at a time too
      try {
        takeAudio(await openTrack({ audio: true }));
      } catch (error) {
        if (!closed) onProblem("microphone-lost");
        throw error;
      }
      await onTrack(audio);
    });
  const restoreCamera = () =>
    run(async () => {
      if (!cameraLost && !(camera && (camera.readyState === "ended" || camera.muted))) return;
      cameraLost = false;
      stop(camera);
      camera = null;
      try {
        await takeCamera(await askFor({ facingMode: facing }));
      } catch (error) {
        if (!closed) onProblem("camera-lost");
        console.error("Call media:", error);
      }
      await publish();
    });
  // Most of what was paused wakes up by itself: a moment for that first.
  let wakeTimer;
  const onVisibility = () => {
    clearTimeout(wakeTimer);
    if (isHidden()) return;
    wakeTimer = setTimeout(() => {
      restoreAudio();
      restoreCamera();
    }, WAKE_UP_MS);
  };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    // Opens the microphone, and the camera for a video call. Throws if there is
    // no microphone; without a camera the call goes on with the camera off.
    // Resolves to false if the call ended meanwhile.
    open: async ({ video }) => {
      const devices = navigator.mediaDevices;
      let stream;
      let cameraFailed = false;
      try {
        // One question for both.
        stream = await devices.getUserMedia({ audio: true, video: video ? { ...SIZES[size], facingMode: "user" } : false });
      } catch (error) {
        if (!video) throw error;
        stream = await devices.getUserMedia({ audio: true });
        cameraFailed = true;
      }
      if (closed) {
        stream.getTracks().forEach((track) => track.stop());
        return false;
      }
      takeAudio(stream.getAudioTracks()[0]);
      const [track] = stream.getVideoTracks();
      if (track) await takeCamera(track);
      if (closed) return false;
      black = makeBlackTrack();
      ready = true;
      report();
      if (cameraFailed) onProblem("camera");
      return true;
    },

    // What to send, as it is now.
    tracks: () => ({ stream: outgoing, audio, video: current() }),

    setMuted: (next) => {
      muted = next;
      if (audio) audio.enabled = !muted;
    },

    toggleCamera: () =>
      run(async () => {
        cameraLost = false; // their choice counts now
        if (camera) {
          stop(camera);
          camera = null;
          await publish();
          return;
        }
        try {
          await takeCamera(await askFor({ facingMode: facing }));
        } catch (error) {
          if (!closed) onProblem("camera");
          throw error;
        }
        await publish();
      }),

    // Front ↔ back on a phone; the next one on a computer with several.
    switchCamera: () =>
      run(async () => {
        if (!camera || screen) return;
        const { deviceId, facingMode } = camera.getSettings?.() ?? {};
        const before = facing;
        const isPhone = facingMode === "user" || facingMode === "environment";
        let attempts;
        if (isPhone) {
          const wanted = facing === "user" ? "environment" : "user";
          // "exact": the browser may otherwise hand the same camera back. The
          // plain wish is for the few that don't know "exact" here.
          attempts = [{ facingMode: { exact: wanted } }, { facingMode: wanted }];
        } else {
          const cameras = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === "videoinput");
          const index = cameras.findIndex((device) => device.deviceId === deviceId);
          const next = cameras[(index + 1) % cameras.length];
          attempts = next && next.deviceId !== deviceId ? [{ deviceId: { exact: next.deviceId } }] : [];
        }
        if (attempts.length === 0) return;

        stop(camera);
        camera = null;
        for (const constraints of attempts) {
          try {
            const track = await askFor(constraints);
            if (isPhone) facing = before === "user" ? "environment" : "user";
            await takeCamera(track);
            break;
          } catch (error) {
            if (closed) throw error;
          }
        }
        if (!camera) {
          onProblem("switch");
          facing = before;
          // Back to the one that worked; if even that fails, the camera is off.
          const track = await askFor(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: before }).catch(() => null);
          if (track) await takeCamera(track);
        }
        await publish();
      }),

    toggleScreen: () =>
      run(async () => {
        if (screen) {
          stop(screen);
          screen = null;
          await publish();
          return;
        }
        let track;
        try {
          [track] = (await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } }, audio: false })).getVideoTracks();
        } catch (error) {
          if (error?.name === "NotAllowedError") return; // closed the browser's question
          onProblem("screen");
          throw error;
        }
        if (closed) {
          stop(track);
          return;
        }
        screen = track;
        screen.contentHint = "detail"; // sharp text matters more than smooth motion
        // "Stop sharing" in the browser's own bar.
        screen.onended = () => {
          if (screen !== track) return;
          screen = null;
          publish();
        };
        await publish();
      }),

    // Call over: every light off.
    close: () => {
      closed = true;
      clearTimeout(wakeTimer);
      document.removeEventListener("visibilitychange", onVisibility);
      [audio, camera, screen, black].forEach(stop);
      audio = camera = screen = black = null;
    },
  };
};

// What went wrong, in words, for a toast.
export const MEDIA_PROBLEMS = {
  camera: { title: "Camera didn't open", description: "Allow it in the browser's site settings, or close other apps using it. The call goes on without it." },
  switch: { title: "Couldn't change the camera" },
  screen: { title: "Couldn't share the screen" },
  "microphone-lost": { title: "Your microphone stopped", description: "They can't hear you. Another app may be using it." },
  "camera-lost": { title: "Your camera stopped", description: "Another app may be using it. Tap the camera button to try again." },
};

/**
 * Lightweight Web Audio API voice activity detector using AnalyserNode.
 * Monitors an audio MediaStreamTrack and fires callbacks when speaking state changes.
 */
export function createActiveSpeakerMonitor(
  stream: MediaStream,
  onSpeakingChange: (isSpeaking: boolean) => void,
): () => void {
  const audioTracks = stream.getAudioTracks();
  if (audioTracks.length === 0 || typeof window === 'undefined') {
    onSpeakingChange(false);
    return () => undefined;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) {
    return () => undefined;
  }

  let ctx: AudioContext | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let analyser: AnalyserNode | null = null;
  let rafOrTimer: number | null = null;
  let closed = false;
  let currentlySpeaking = false;
  let lastSpokeAt = 0;

  try {
    ctx = new AudioCtx();
    source = ctx.createMediaStreamSource(new MediaStream([audioTracks[0]]));
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.5;
    source.connect(analyser);

    const data = new Uint8Array(analyser.frequencyBinCount);
    const SPEAK_THRESHOLD = 18; // RMS-like average energy threshold
    const HOLD_MS = 450;

    const sample = () => {
      if (closed || !analyser) return;

      const track = audioTracks[0];
      if (!track || !track.enabled || track.readyState === 'ended') {
        if (currentlySpeaking) {
          currentlySpeaking = false;
          onSpeakingChange(false);
        }
        return;
      }

      analyser.getByteFrequencyData(data);
      let sum = 0;
      // Focus on speech frequency bins (low-mid bins)
      const speechBins = Math.min(data.length, 48);
      for (let i = 0; i < speechBins; i++) {
        sum += data[i];
      }
      const avg = sum / speechBins;
      const now = performance.now();

      if (avg >= SPEAK_THRESHOLD) {
        lastSpokeAt = now;
        if (!currentlySpeaking) {
          currentlySpeaking = true;
          onSpeakingChange(true);
        }
      } else if (currentlySpeaking && now - lastSpokeAt > HOLD_MS) {
        currentlySpeaking = false;
        onSpeakingChange(false);
      }
    };

    const intervalId = window.setInterval(sample, 120);
    rafOrTimer = intervalId;
  } catch {
    // Graceful no-op if browser blocks AudioContext until gesture
  }

  return () => {
    closed = true;
    if (rafOrTimer !== null) {
      window.clearInterval(rafOrTimer);
    }
    try {
      source?.disconnect();
      analyser?.disconnect();
      if (ctx && ctx.state !== 'closed') {
        void ctx.close();
      }
    } catch {
      // Ignore cleanup errors
    }
  };
}

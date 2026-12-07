import { useCallback, useEffect, useRef, useState } from 'react';

export interface MediaDeviceLists {
  audioInputs: MediaDeviceInfo[];
  videoInputs: MediaDeviceInfo[];
  audioOutputs: MediaDeviceInfo[];
}

export interface UseMediaDevicesOptions {
  initialMuted?: boolean;
  initialCameraOff?: boolean;
  initialAudioOnly?: boolean;
}

export function useMediaDevices(options: UseMediaDevicesOptions = {}) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [devices, setDevices] = useState<MediaDeviceLists>({
    audioInputs: [],
    videoInputs: [],
    audioOutputs: [],
  });
  const [selectedAudioInput, setSelectedAudioInput] = useState<string>('');
  const [selectedVideoInput, setSelectedVideoInput] = useState<string>('');
  const [selectedAudioOutput, setSelectedAudioOutput] = useState<string>('');

  const [isMuted, setIsMuted] = useState<boolean>(options.initialMuted ?? false);
  const [isCameraOff, setIsCameraOff] = useState<boolean>(
    options.initialCameraOff ?? false,
  );
  const [isAudioOnly, setIsAudioOnly] = useState<boolean>(
    options.initialAudioOnly ?? false,
  );
  const [isScreenSharing, setIsScreenSharing] = useState<boolean>(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const cameraOffBeforeAudioOnlyRef = useRef<boolean>(false);

  const refreshDeviceList = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = all.filter((d) => d.kind === 'audioinput');
      const videoInputs = all.filter((d) => d.kind === 'videoinput');
      const audioOutputs = all.filter((d) => d.kind === 'audiooutput');
      setDevices({ audioInputs, videoInputs, audioOutputs });

      setSelectedAudioInput((prev) => prev || audioInputs[0]?.deviceId || '');
      setSelectedVideoInput((prev) => prev || videoInputs[0]?.deviceId || '');
      setSelectedAudioOutput((prev) => prev || audioOutputs[0]?.deviceId || '');
    } catch {
      // Ignore enumerate failures before permission grant
    }
  }, []);

  const stopStreamTracks = useCallback((stream: MediaStream | null) => {
    if (!stream) return;
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore stop errors
      }
    });
  }, []);

  const startLocalMedia = useCallback(
    async (audioId?: string, videoId?: string, audioOnlyMode?: boolean) => {
      setIsInitializing(true);
      setMediaError(null);

      const wantAudioOnly = audioOnlyMode ?? isAudioOnly;

      try {
        const constraints: MediaStreamConstraints = {
          audio: audioId
            ? { deviceId: { exact: audioId }, echoCancellation: true, noiseSuppression: true }
            : { echoCancellation: true, noiseSuppression: true },
          video: wantAudioOnly
            ? false
            : videoId
              ? {
                  deviceId: { exact: videoId },
                  width: { ideal: 1280, max: 1280 },
                  height: { ideal: 720, max: 720 },
                  frameRate: { ideal: 24, max: 30 },
                }
              : {
                  width: { ideal: 1280, max: 1280 },
                  height: { ideal: 720, max: 720 },
                  frameRate: { ideal: 24, max: 30 },
                },
        };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
        } catch {
          // Fallback to audio-only if camera fails or is unavailable
          stream = await navigator.mediaDevices.getUserMedia({
            audio: constraints.audio,
            video: false,
          });
          setIsCameraOff(true);
        }

        stopStreamTracks(localStreamRef.current);

        stream.getAudioTracks().forEach((t) => {
          t.enabled = !isMuted;
        });
        stream.getVideoTracks().forEach((t) => {
          t.enabled = !isCameraOff && !wantAudioOnly;
        });

        localStreamRef.current = stream;
        setLocalStream(stream);
        await refreshDeviceList();
        return stream;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Camera/microphone permission was denied or no device was found.';
        setMediaError(message);
        return null;
      } finally {
        setIsInitializing(false);
      }
    },
    [isAudioOnly, isCameraOff, isMuted, refreshDeviceList, stopStreamTracks],
  );

  // Sync audio track enabled state cleanly
  const setAudioEnabled = useCallback((enabled: boolean) => {
    setIsMuted(!enabled);
    const stream = localStreamRef.current;
    if (stream) {
      stream.getAudioTracks().forEach((track) => {
        track.enabled = enabled;
      });
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      const stream = localStreamRef.current;
      if (stream) {
        stream.getAudioTracks().forEach((t) => {
          t.enabled = !nextMuted;
        });
      }
      return nextMuted;
    });
  }, []);

  const acquireVideoTrack = useCallback(async (): Promise<MediaStreamTrack | null> => {
    if (!navigator.mediaDevices?.getUserMedia) return null;
    try {
      const camStream = await navigator.mediaDevices.getUserMedia({
        video: selectedVideoInput
          ? {
              deviceId: { exact: selectedVideoInput },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      const newVideoTrack = camStream.getVideoTracks()[0];
      if (!newVideoTrack) return null;

      if (localStreamRef.current) {
        localStreamRef.current.addTrack(newVideoTrack);
        const refreshed = new MediaStream(localStreamRef.current.getTracks());
        localStreamRef.current = refreshed;
        setLocalStream(refreshed);
      } else {
        const fresh = new MediaStream([newVideoTrack]);
        localStreamRef.current = fresh;
        setLocalStream(fresh);
      }
      return newVideoTrack;
    } catch {
      return null;
    }
  }, [selectedVideoInput]);

  const toggleCamera = useCallback(async (): Promise<{
    isCameraOff: boolean;
    track: MediaStreamTrack | null;
  }> => {
    if (isAudioOnly) {
      // Turning camera on exits audio-only mode
      setIsAudioOnly(false);
    }

    const stream = localStreamRef.current;
    const nextOff = !isCameraOff;
    setIsCameraOff(nextOff);

    if (stream) {
      const videoTracks = stream.getVideoTracks();
      if (videoTracks.length > 0) {
        videoTracks.forEach((t) => {
          t.enabled = !nextOff;
        });
        return { isCameraOff: nextOff, track: nextOff ? null : videoTracks[0] };
      }
    }

    // If we currently have no video track (e.g. started in audio-only), acquire one now
    if (!nextOff) {
      const newVideoTrack = await acquireVideoTrack();
      if (newVideoTrack) {
        return { isCameraOff: false, track: newVideoTrack };
      }
      setIsCameraOff(true);
      return { isCameraOff: true, track: null };
    }
    return { isCameraOff: nextOff, track: null };
  }, [acquireVideoTrack, isAudioOnly, isCameraOff]);

  const toggleAudioOnly = useCallback(async (): Promise<{
    isAudioOnly: boolean;
    isCameraOff: boolean;
    track: MediaStreamTrack | null;
  }> => {
    const nextAudioOnly = !isAudioOnly;
    setIsAudioOnly(nextAudioOnly);

    const stream = localStreamRef.current;
    if (nextAudioOnly) {
      cameraOffBeforeAudioOnlyRef.current = isCameraOff;
      setIsCameraOff(true);
      if (stream) {
        stream.getVideoTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      return { isAudioOnly: true, isCameraOff: true, track: null };
    }

    const shouldKeepOff = cameraOffBeforeAudioOnlyRef.current;
    setIsCameraOff(shouldKeepOff);
    if (!shouldKeepOff) {
      const videoTracks = stream?.getVideoTracks() ?? [];
      if (videoTracks.length > 0) {
        videoTracks.forEach((t) => {
          t.enabled = true;
        });
        return { isAudioOnly: false, isCameraOff: false, track: videoTracks[0] };
      }
      const acquired = await acquireVideoTrack();
      if (acquired) {
        return { isAudioOnly: false, isCameraOff: false, track: acquired };
      }
      setIsCameraOff(true);
      return { isAudioOnly: false, isCameraOff: true, track: null };
    }

    return { isAudioOnly: false, isCameraOff: true, track: null };
  }, [acquireVideoTrack, isAudioOnly, isCameraOff]);

  const stopScreenShare = useCallback((): MediaStreamTrack | null => {
    stopStreamTracks(screenStreamRef.current);
    screenStreamRef.current = null;
    setScreenStream(null);
    setIsScreenSharing(false);

    const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
    if (camTrack) {
      const shouldEnable = !isCameraOff && !isAudioOnly;
      camTrack.enabled = shouldEnable;
      return shouldEnable ? camTrack : null;
    }
    return null;
  }, [isAudioOnly, isCameraOff, stopStreamTracks]);

  const startScreenShare = useCallback(
    async (
      onEndedExternal?: (restoredTrack: MediaStreamTrack | null) => void,
    ): Promise<MediaStreamTrack | null> => {
      if (!navigator.mediaDevices?.getDisplayMedia) return null;
      try {
        const display = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 24, max: 30 } },
          audio: false,
        });
        const track = display.getVideoTracks()[0];
        if (!track) return null;

        track.onended = () => {
          const restored = stopScreenShare();
          onEndedExternal?.(restored);
        };

        screenStreamRef.current = display;
        setScreenStream(display);
        setIsScreenSharing(true);
        return track;
      } catch {
        return null;
      }
    },
    [stopScreenShare],
  );

  const switchAudioInput = useCallback(
    async (deviceId: string) => {
      setSelectedAudioInput(deviceId);
      const stream = localStreamRef.current;
      if (!stream) return null;

      try {
        const fresh = await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true },
        });
        const newTrack = fresh.getAudioTracks()[0];
        if (!newTrack) return null;
        newTrack.enabled = !isMuted;

        stream.getAudioTracks().forEach((t) => {
          stream.removeTrack(t);
          t.stop();
        });
        stream.addTrack(newTrack);
        const updated = new MediaStream(stream.getTracks());
        localStreamRef.current = updated;
        setLocalStream(updated);
        return newTrack;
      } catch {
        return null;
      }
    },
    [isMuted],
  );

  const switchVideoInput = useCallback(
    async (deviceId: string) => {
      setSelectedVideoInput(deviceId);
      const stream = localStreamRef.current;
      if (!stream || isAudioOnly) return null;

      try {
        const fresh = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        const newTrack = fresh.getVideoTracks()[0];
        if (!newTrack) return null;
        newTrack.enabled = !isCameraOff;

        stream.getVideoTracks().forEach((t) => {
          stream.removeTrack(t);
          t.stop();
        });
        stream.addTrack(newTrack);
        const updated = new MediaStream(stream.getTracks());
        localStreamRef.current = updated;
        setLocalStream(updated);
        return newTrack;
      } catch {
        return null;
      }
    },
    [isAudioOnly, isCameraOff],
  );

  const stopAllMedia = useCallback(() => {
    stopStreamTracks(localStreamRef.current);
    stopStreamTracks(screenStreamRef.current);
    localStreamRef.current = null;
    screenStreamRef.current = null;
    setLocalStream(null);
    setScreenStream(null);
    setIsScreenSharing(false);
  }, [stopStreamTracks]);

  useEffect(() => {
    const handler = () => {
      void refreshDeviceList();
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', handler);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', handler);
    };
  }, [refreshDeviceList]);

  return {
    localStream,
    screenStream,
    devices,
    selectedAudioInput,
    selectedVideoInput,
    selectedAudioOutput,
    setSelectedAudioOutput,
    isMuted,
    isCameraOff,
    isAudioOnly,
    isScreenSharing,
    mediaError,
    isInitializing,
    startLocalMedia,
    setAudioEnabled,
    toggleMute,
    toggleCamera,
    toggleAudioOnly,
    startScreenShare,
    stopScreenShare,
    switchAudioInput,
    switchVideoInput,
    stopAllMedia,
  };
}

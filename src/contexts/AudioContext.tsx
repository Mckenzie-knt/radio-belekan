import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { registerMediaHandlers, updateMediaMetadata, updatePlaybackState, updatePosition } from "@/lib/mediaSession";

interface AudioState {
  isPlaying: boolean;
  isLive: boolean;
  volume: number;
  currentTrack: { title: string; show?: string; url: string } | null;
  streamUrl: string;
  lowStreamUrl: string;
  currentTime: number;
  duration: number;
  quality: "hd" | "low";
}

interface AudioContextType extends AudioState {
  playLive: () => void;
  playTrack: (track: { title: string; show?: string; url: string }) => void;
  pause: () => void;
  togglePlay: () => void;
  setVolume: (v: number) => void;
  setStreamUrl: (url: string) => void;
  seek: (time: number) => void;
}

const AudioCtx = createContext<AudioContextType | null>(null);

const DEFAULT_STREAM = "https://stream.zeno.fm/khzf1fg4muhvv";

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<AudioState>({
    isPlaying: false,
    isLive: false,
    volume: 0.8,
    currentTrack: null,
    streamUrl: DEFAULT_STREAM,
    lowStreamUrl: "",
    currentTime: 0,
    duration: 0,
    quality: "hd",
  });
  const mainStreamRef = useRef(DEFAULT_STREAM);
  const isPlayingRef = useRef(false);

  // Charge les flux HD et bas debit depuis la base, avec detection de la qualite reseau
  useEffect(() => {
    supabase
      .from("radio_config")
      .select("key, value")
      .in("key", ["stream_url", "stream_url_low"])
      .then(({ data }) => {
        const hd = data?.find(r => r.key === "stream_url")?.value;
        const low = data?.find(r => r.key === "stream_url_low")?.value;
        if (hd) mainStreamRef.current = hd;
        const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
        const slow = conn ? ["slow-2g", "2g"].includes(conn.effectiveType ?? "") : false;
        setState(s => ({
          ...s,
          lowStreamUrl: low ?? "",
          quality: slow && low ? "low" : "hd",
          streamUrl: slow && low ? low : (hd ?? s.streamUrl),
        }));
      });
  }, []);

  // Bascule automatique HD <-> bas debit quand la connexion change (en lecture live)
  useEffect(() => {
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string; addEventListener?: (t: string, l: () => void) => void; removeEventListener?: (t: string, l: () => void) => void } }).connection;
    if (!conn?.addEventListener) return;
    const onChange = () => {
      const slow = ["slow-2g", "2g"].includes(conn.effectiveType ?? "");
      setState(s => {
        if (!s.isLive || !s.isPlaying) return s;
        const target = slow && s.lowStreamUrl ? s.lowStreamUrl : mainStreamRef.current;
        if (!target || s.streamUrl === target) return s;
        const audio = audioRef.current;
        if (audio) {
          audio.src = target;
          audio.play().catch(() => {});
        }
        return { ...s, streamUrl: target, quality: slow ? "low" : "hd" };
      });
    };
    conn.addEventListener("change", onChange);
    return () => conn.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    const audio = new Audio();
    audio.volume = state.volume;
    audioRef.current = audio;

    const onTimeUpdate = () => {
      setState(s => ({ ...s, currentTime: audio.currentTime }));
    };
    const onLoadedMetadata = () => {
      setState(s => ({ ...s, duration: audio.duration || 0 }));
    };
    const onDurationChange = () => {
      setState(s => ({ ...s, duration: audio.duration || 0 }));
    };

    // Watchdog : reconnexion automatique 3 s apres une coupure reseau pendant la lecture
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    const onError = () => {
      if (!isPlayingRef.current) return;
      toast.warning("Flux interrompu, reconnexion en cours...");
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        const a = audioRef.current;
        if (a && isPlayingRef.current) {
          a.load();
          a.play().catch(() => {});
        }
      }, 3000);
    };
    audio.addEventListener("error", onError);

    // Etat reel de l'audio -> notification (et etat de l'app si pause depuis le rideau)
    const onPlay = () => { updatePlaybackState("playing"); setState(s => ({ ...s, isPlaying: true })); };
    const onPause = () => { updatePlaybackState("paused"); setState(s => ({ ...s, isPlaying: false })); };
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    let lastPos = 0;
    audio.addEventListener("timeupdate", () => {
      if (Math.abs(audio.currentTime - lastPos) >= 5) {
        lastPos = audio.currentTime;
        updatePosition(audio.currentTime, audio.duration);
      }
    });
    registerMediaHandlers({
      play: () => { audio.play().catch(() => {}); },
      pause: () => audio.pause(),
      stop: () => { audio.pause(); updatePlaybackState("none"); },
      seekBy: (d) => {
        if (!isFinite(audio.duration)) return;
        audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + d));
      },
      seekTo: (t) => { if (isFinite(audio.duration)) audio.currentTime = t; },
    });

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("durationchange", onDurationChange);

    return () => {
      clearTimeout(reconnectTimer);
      audio.removeEventListener("error", onError);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("durationchange", onDurationChange);
      audio.pause();
    };
  }, []);

  // Miroir de l'etat de lecture pour les callbacks hors cycle React (watchdog)
  useEffect(() => {
    isPlayingRef.current = state.isPlaying;
  }, [state.isPlaying]);

  const playLive = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = state.streamUrl;
    audio.play().catch(() => {});
    updateMediaMetadata("En direct");
    setState(s => ({ ...s, isPlaying: true, isLive: true, currentTime: 0, duration: 0, currentTrack: { title: "En Direct", url: s.streamUrl } }));
  }, [state.streamUrl]);

  const playTrack = useCallback((track: { title: string; show?: string; url: string }) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = track.url;
    audio.play().catch(() => {});
    updateMediaMetadata(track.title, track.show);
    setState(s => ({ ...s, isPlaying: true, isLive: false, currentTime: 0, duration: 0, currentTrack: track }));
  }, []);

  const pause = useCallback(() => {
    audioRef.current?.pause();
    setState(s => ({ ...s, isPlaying: false }));
  }, []);

  const togglePlay = useCallback(() => {
    if (state.isPlaying) {
      pause();
    } else if (state.currentTrack) {
      audioRef.current?.play().catch(() => {});
      setState(s => ({ ...s, isPlaying: true }));
    } else {
      playLive();
    }
  }, [state.isPlaying, state.currentTrack, pause, playLive]);

  const setVolume = useCallback((v: number) => {
    if (audioRef.current) audioRef.current.volume = v;
    setState(s => ({ ...s, volume: v }));
  }, []);

  const setStreamUrl = useCallback((url: string) => {
    setState(s => ({ ...s, streamUrl: url }));
  }, []);

  const seek = useCallback((time: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = time;
    setState(s => ({ ...s, currentTime: time }));
  }, []);

  return (
    <AudioCtx.Provider value={{ ...state, playLive, playTrack, pause, togglePlay, setVolume, setStreamUrl, seek }}>
      {children}
    </AudioCtx.Provider>
  );
}

export function useAudio() {
  const ctx = useContext(AudioCtx);
  if (!ctx) throw new Error("useAudio must be used within AudioProvider");
  return ctx;
}

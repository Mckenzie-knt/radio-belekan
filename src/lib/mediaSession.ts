import { MediaSession } from "@capgo/capacitor-media-session";

// Session multimedia : notification Android (rideau, ecran verrouille, Bluetooth) + service de lecture en arriere-plan.
// Sur le web, le plugin s'appuie sur navigator.mediaSession.
type Handlers = {
  play: () => void;
  pause: () => void;
  stop: () => void;
  seekBy: (delta: number) => void;
  seekTo: (time: number) => void;
};

const safe = (p: Promise<unknown>) => p.catch((e) => console.warn("MediaSession", e));

export function registerMediaHandlers(h: Handlers) {
  safe(MediaSession.setActionHandler({ action: "play" }, () => h.play()));
  safe(MediaSession.setActionHandler({ action: "pause" }, () => h.pause()));
  safe(MediaSession.setActionHandler({ action: "stop" }, () => h.stop()));
  safe(MediaSession.setActionHandler({ action: "seekbackward" }, () => h.seekBy(-10)));
  safe(MediaSession.setActionHandler({ action: "seekforward" }, () => h.seekBy(10)));
  safe(MediaSession.setActionHandler({ action: "seekto" }, (d) => {
    if (typeof d.seekTime === "number") h.seekTo(d.seekTime);
  }));
}

export function updateMediaMetadata(title: string, show?: string) {
  // URL publique absolue : dans la WebView Android, window.location.origin vaut https://localhost (injoignable)
  const art = "https://raw.githubusercontent.com/Mckenzie-knt/radio-belekan/main/src/assets/radio-logo.png";
  safe(MediaSession.setMetadata({
    title,
    artist: show || "Radio Belekan de Kati",
    album: "Radio Belekan de Kati",
    artwork: [{ src: art, sizes: "512x512", type: "image/png" }],
  }));
}

export function updatePlaybackState(state: "playing" | "paused" | "none") {
  safe(MediaSession.setPlaybackState({ playbackState: state }));
}

export function updatePosition(position: number, duration: number) {
  if (!duration || !isFinite(duration)) return;
  safe(MediaSession.setPositionState({ position: Math.min(position, duration), duration, playbackRate: 1 }));
}

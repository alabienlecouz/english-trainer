"use client";

import { useEffect, useRef } from "react";
import type { Video } from "@/lib/types";
import { SourceLine } from "./ArticleView";

interface YouTubeApi {
  Player: new (element: HTMLElement, options: { events: { onError: () => void } }) => { destroy?: () => void };
}
declare global {
  interface Window {
    YT?: Partial<YouTubeApi>;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YouTubeApi> | undefined;
function loadApi() {
  apiPromise ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT as YouTubeApi);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT as YouTubeApi);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      apiPromise = undefined;
      reject(new Error("YouTube player script blocked"));
    };
    document.head.append(script);
  });
  return apiPromise;
}

export function VideoView({ video, onUnplayable }: { video: Video; onUnplayable: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const handler = useRef(onUnplayable);
  useEffect(() => {
    handler.current = onUnplayable;
  });

  useEffect(() => {
    let active = true;
    void loadApi().then((api) => {
      // Attaches to the existing iframe, so the video plays even if this script is blocked.
      if (active && frame.current) new api.Player(frame.current, { events: { onError: () => active && handler.current() } });
    }).catch((error) => console.warn("Unplayable videos cannot be detected:", error));
    return () => {
      active = false;
    };
  }, [video.videoId]);

  return (
    <section className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold text-balance sm:text-3xl">{video.title}</h1>
      <div className="mt-2 mb-5"><SourceLine content={video} /></div>
      <iframe
        key={video.videoId}
        ref={frame}
        className="aspect-video w-full rounded-xl bg-black"
        src={`https://www.youtube-nocookie.com/embed/${video.videoId}?enablejsapi=1&rel=0&cc_load_policy=0&hl=en`}
        title={video.title}
        allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <p className="mt-4 text-muted">Try without subtitles first. The transcript opens once you have answered the questions.</p>
    </section>
  );
}

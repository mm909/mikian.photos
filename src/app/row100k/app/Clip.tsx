"use client";

import { useEffect, useRef, useState } from "react";

/* A CLIP OF THE APP THAT IS NEVER BLACK (owner, 2026-11-28: "when I
 * scrolled back up, the ones at the very top ... were all black"). A
 * phone lets go of a video's frames once it is off the screen, and a
 * paused one can come back as a black box. So the still sits under the
 * video and the video is only seen while it is actually playing: it plays
 * when it comes into view, stops when it leaves or the tab is hidden, and
 * the still shows whenever it is not playing. With reduced motion it is
 * the still. */
export function Clip({ src, poster, alt, eager = false }: { src: string; poster: string; alt: string; eager?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let seen = false;
    const go = () => {
      if (seen && !document.hidden) v.play().catch(() => setOn(false));
      else v.pause();
    };
    const io = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        go();
      },
      { threshold: 0.2 },
    );
    io.observe(v);
    const playing = () => setOn(true);
    const off = () => setOn(false);
    v.addEventListener("playing", playing);
    v.addEventListener("pause", off);
    v.addEventListener("emptied", off);
    v.addEventListener("error", off);
    document.addEventListener("visibilitychange", go);
    return () => {
      io.disconnect();
      v.removeEventListener("playing", playing);
      v.removeEventListener("pause", off);
      v.removeEventListener("emptied", off);
      v.removeEventListener("error", off);
      document.removeEventListener("visibilitychange", go);
    };
  }, []);
  return (
    <div className="al-clip">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={poster} alt={alt} width={584} height={1264} loading={eager ? "eager" : "lazy"} decoding="async" />
      <video ref={ref} src={src} muted loop playsInline preload={eager ? "auto" : "metadata"} aria-hidden="true" style={{ opacity: on ? 1 : 0 }} />
    </div>
  );
}

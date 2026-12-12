import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

export function Reveal({ children, className, delayMs = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const fallbackTimer = setTimeout(() => setVisible(true), 800);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            clearTimeout(fallbackTimer);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px 24px 0px" }
    );

    observer.observe(el);
    return () => {
      clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={cn(
        "transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform",
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8",
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * Mandatory Tagline Reveal section (B11):
 * Words start at 30% opacity and transition individually in reading order as the section scrolls into view.
 */
export function TaglineReveal({
  lines,
  className,
}: {
  lines: string[];
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wordsByLine = lines.map((line) => line.trim().split(/\s+/));
  const totalWords = wordsByLine.reduce((acc, arr) => acc + arr.length, 0);

  const [activeWordCount, setActiveWordCount] = useState<number>(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return totalWords;
    }
    return 0;
  });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setActiveWordCount(totalWords);
      return;
    }

    let rafId = 0;
    let inView = false;

    const updateProgress = () => {
      rafId = 0;
      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 800;
      // Progress moves smoothly from 0 (entering bottom 85%) to 1 (reaching upper 35%)
      const start = viewportH * 0.85;
      const end = viewportH * 0.35;
      const raw = (start - rect.top) / (start - end);
      const clamped = Math.min(1, Math.max(0, raw));
      const count = Math.round(clamped * totalWords);
      setActiveWordCount((prev) => Math.max(prev, count));
    };

    const onScroll = () => {
      if (!inView || rafId) return;
      rafId = requestAnimationFrame(updateProgress);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        inView = Boolean(entries[0]?.isIntersecting);
        if (inView) {
          updateProgress();
        }
      },
      { threshold: 0.05 }
    );

    observer.observe(el);
    window.addEventListener("scroll", onScroll, { passive: true });
    updateProgress();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [totalWords]);

  let runningIdx = 0;

  return (
    <div ref={containerRef} className={cn("max-w-[680px]", className)}>
      <h2 className="heading-2 leading-tight text-slate-950">
        {wordsByLine.map((words, lineIdx) => (
          <span key={lineIdx} className="block">
            {words.map((word, wordIdx) => {
              const idx = runningIdx++;
              const isActive = idx < activeWordCount;
              return (
                <span
                  key={`${lineIdx}-${wordIdx}`}
                  className={cn(
                    "inline-block transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] mr-2.5",
                    isActive ? "opacity-100" : "opacity-30"
                  )}
                >
                  {word}
                </span>
              );
            })}
          </span>
        ))}
      </h2>
    </div>
  );
}

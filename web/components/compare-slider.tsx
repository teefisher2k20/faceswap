"use client";

import { useState } from "react";

type CompareSliderProps = {
  beforeUrl: string;
  afterUrl: string;
  isMock: boolean;
};

export function CompareSlider({ beforeUrl, afterUrl, isMock }: CompareSliderProps) {
  const [position, setPosition] = useState(50);

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-md border border-border bg-foreground">
      {/* eslint-disable-next-line @next/next/no-img-element -- local blob URLs */}
      <img src={afterUrl} alt="Swap result" className="absolute inset-0 size-full object-contain" />
      <div
        className="absolute inset-0"
        style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        aria-hidden="true"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- local blob URLs */}
        <img src={beforeUrl} alt="" className="size-full object-contain" />
      </div>

      {isMock && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 -rotate-12 bg-mock/90 py-2 text-center font-mono text-sm font-medium tracking-widest text-mock-foreground"
        >
          PLACEHOLDER RESULT
        </div>
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 w-px bg-primary-foreground"
        style={{ left: `${position}%` }}
      >
        <span className="absolute left-1/2 top-1/2 flex h-8 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-sm border border-foreground/30 bg-primary-foreground" />
      </div>

      <span className="pointer-events-none absolute left-2 top-2 rounded-sm bg-foreground/70 px-1.5 py-0.5 font-mono text-xs text-primary-foreground">
        target
      </span>
      <span className="pointer-events-none absolute right-2 top-2 rounded-sm bg-foreground/70 px-1.5 py-0.5 font-mono text-xs text-primary-foreground">
        {isMock ? "mock" : "swapped"}
      </span>

      <input
        type="range"
        min={0}
        max={100}
        value={position}
        onChange={(event) => setPosition(Number(event.target.value))}
        aria-label="Compare target and result"
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}

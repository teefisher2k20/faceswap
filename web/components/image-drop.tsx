"use client";

import { useId, useState, type DragEvent } from "react";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES } from "@/lib/swap-config";

type ImageDropProps = {
  label: string;
  hint: string;
  previewUrl: string | null;
  onSelect: (file: File) => void;
  onError: (message: string) => void;
};

function RegistrationMarks() {
  const mark = "absolute size-3 border-foreground/50";
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-2">
      <span className={`${mark} left-0 top-0 border-l border-t`} />
      <span className={`${mark} right-0 top-0 border-r border-t`} />
      <span className={`${mark} bottom-0 left-0 border-b border-l`} />
      <span className={`${mark} bottom-0 right-0 border-b border-r`} />
    </span>
  );
}

export function ImageDrop({ label, hint, previewUrl, onSelect, onError }: ImageDropProps) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  function accept(file: File | undefined) {
    if (!file) return;
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      onError(`${label}: use a JPEG, PNG, or WebP image.`);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      onError(`${label}: image must be under ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`);
      return;
    }
    onSelect(file);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    accept(event.dataTransfer.files[0]);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{label}</span>
        <span className="font-mono text-xs text-muted">{hint}</span>
      </div>
      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`relative flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-md border bg-surface transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${
          dragging ? "border-primary" : "border-border hover:border-foreground/40"
        }`}
      >
        {previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not optimizable
          <img src={previewUrl} alt={`${label} preview`} className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 px-4 text-center">
            <span className="text-sm">Drop image or browse</span>
            <span className="font-mono text-xs text-muted">JPEG / PNG / WebP, 2 MB max</span>
          </span>
        )}
        <RegistrationMarks />
        <input
          id={inputId}
          type="file"
          aria-label={`${label} image`}
          accept={ALLOWED_IMAGE_TYPES.join(",")}
          className="sr-only"
          onChange={(event) => {
            accept(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>
    </div>
  );
}

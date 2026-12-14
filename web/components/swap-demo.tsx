"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ImageDrop } from "@/components/image-drop";
import { CompareSlider } from "@/components/compare-slider";
import {
  SWAP_MODELS,
  type MockSwapResponse,
  type SwapErrorResponse,
  type SwapModelId,
} from "@/lib/swap-config";

type Picked = { file: File; url: string } | null;

type SwapResult = {
  url: string;
  isMock: boolean;
  model: SwapModelId;
  message: string;
};

export function SwapDemo({ backendConfigured }: { backendConfigured: boolean }) {
  const [source, setSource] = useState<Picked>(null);
  const [target, setTarget] = useState<Picked>(null);
  const [model, setModel] = useState<SwapModelId>("original");
  const [consent, setConsent] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SwapResult | null>(null);

  const ownedUrls = useRef(new Set<string>());

  useEffect(() => {
    const urls = ownedUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  function trackUrl(blob: Blob) {
    const url = URL.createObjectURL(blob);
    ownedUrls.current.add(url);
    return url;
  }

  function releaseUrl(url: string | undefined) {
    if (!url || !ownedUrls.current.has(url)) return;
    URL.revokeObjectURL(url);
    ownedUrls.current.delete(url);
  }

  function replacePicked(setter: typeof setSource, previous: Picked, file: File) {
    releaseUrl(previous?.url);
    setter({ file, url: trackUrl(file) });
    setError(null);
    if (result) {
      if (!result.isMock) releaseUrl(result.url);
      setResult(null);
    }
  }

  const canRun = Boolean(source && target && consent && !running);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!source || !target || !consent) return;

    setRunning(true);
    setError(null);

    const body = new FormData();
    body.set("source", source.file);
    body.set("target", target.file);
    body.set("model", model);
    body.set("consent", "true");

    try {
      const response = await fetch("/api/swap", { method: "POST", body });
      const contentType = response.headers.get("content-type") ?? "";

      if (!response.ok) {
        const data = contentType.includes("json")
          ? ((await response.json()) as SwapErrorResponse)
          : null;
        throw new Error(data?.error ?? `Request failed (${response.status}).`);
      }

      if (result && !result.isMock) releaseUrl(result.url);

      if (contentType.includes("json")) {
        const data = (await response.json()) as MockSwapResponse;
        setResult({ url: target.url, isMock: true, model: data.model, message: data.message });
      } else {
        const blob = await response.blob();
        setResult({
          url: trackUrl(blob),
          isMock: false,
          model,
          message: "Swap completed on the GPU backend.",
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setRunning(false);
    }
  }

  const modelLabel = SWAP_MODELS.find((m) => m.id === (result?.model ?? model))?.label;

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-10 md:px-6 lg:grid-cols-2 lg:gap-12">
      <section aria-labelledby="inputs-heading" className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <h1 id="inputs-heading" className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
            Swap a face, see it side by side.
          </h1>
          <p className="max-w-prose leading-relaxed text-muted text-pretty">
            {"Faceswap's models run on a GPU, so this page sends your images to a separately hosted backend and shows the result. "}
            {backendConfigured
              ? "A backend is connected for this deployment."
              : "No backend is connected yet, so results are clearly marked placeholders."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-4">
            <ImageDrop
              label="Source face"
              hint="A"
              previewUrl={source?.url ?? null}
              onSelect={(file) => replacePicked(setSource, source, file)}
              onError={setError}
            />
            <ImageDrop
              label="Target image"
              hint="B"
              previewUrl={target?.url ?? null}
              onSelect={(file) => replacePicked(setTarget, target, file)}
              onError={setError}
            />
          </div>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-sm font-medium">Model</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SWAP_MODELS.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer flex-col gap-0.5 rounded-md border px-3 py-2 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary ${
                    model === option.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-surface hover:border-foreground/40"
                  }`}
                >
                  <input
                    type="radio"
                    name="model"
                    value={option.id}
                    checked={model === option.id}
                    onChange={() => setModel(option.id)}
                    className="sr-only"
                  />
                  <span className="text-sm font-medium">{option.label}</span>
                  <span className={`text-xs ${model === option.id ? "text-primary-foreground/80" : "text-muted"}`}>
                    {option.note}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
            <span>
              I have permission from everyone pictured to use their likeness, and I will not use the result to deceive or harass anyone.
            </span>
          </label>

          <div className="flex flex-col gap-3">
            <button
              type="submit"
              disabled={!canRun}
              className="h-11 rounded-md bg-primary px-5 font-medium text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-40"
            >
              {running ? "Running swap..." : backendConfigured ? "Run swap" : "Run swap (mock)"}
            </button>
            <p aria-live="polite" className="min-h-5 text-sm text-foreground">
              {error && <span role="alert">{error}</span>}
            </p>
          </div>
        </form>
      </section>

      <section aria-labelledby="result-heading" className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="result-heading" className="text-sm font-medium">
            Result
          </h2>
          <span className="font-mono text-xs text-muted">{modelLabel ? `model: ${modelLabel}` : ""}</span>
        </div>

        {result && target ? (
          <>
            <CompareSlider beforeUrl={target.url} afterUrl={result.url} isMock={result.isMock} />
            <div
              className={`flex flex-col gap-1 rounded-md border px-4 py-3 text-sm leading-relaxed ${
                result.isMock ? "border-mock bg-mock/15" : "border-border bg-surface"
              }`}
            >
              <span className="font-mono text-xs font-medium uppercase tracking-wider">
                {result.isMock ? "Mock result" : "Live result"}
              </span>
              <span>{result.message}</span>
              {!result.isMock && (
                <a href={result.url} download="faceswap-result" className="mt-1 font-medium text-primary underline underline-offset-4">
                  Download image
                </a>
              )}
            </div>
          </>
        ) : (
          <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-md border border-dashed border-border bg-surface">
            {running && (
              <span aria-hidden="true" className="animate-scan absolute inset-x-0 top-0 h-full bg-linear-to-b from-transparent via-primary/15 to-transparent" />
            )}
            <p className="max-w-xs px-6 text-center text-sm leading-relaxed text-muted">
              {running
                ? "Aligning faces and running the model..."
                : "Add a source face and a target image, then run the swap. Drag across the result to compare."}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

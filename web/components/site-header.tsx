export function SiteHeader({ backendConfigured }: { backendConfigured: boolean }) {
  return (
    <header className="border-b border-border">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 md:px-6">
        <div className="flex items-baseline gap-2">
          <span className="text-lg font-semibold tracking-tight">faceswap</span>
          <span className="font-mono text-xs text-muted">/ web demo</span>
        </div>
        <div
          className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-1.5 font-mono text-xs"
          role="status"
        >
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${backendConfigured ? "bg-primary" : "bg-mock"}`}
          />
          <span>{backendConfigured ? "GPU backend: connected" : "GPU backend: mock mode"}</span>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted md:flex-row md:items-center md:justify-between md:px-6">
        <p>Faceswap is free software released under the GPLv3.</p>
        <nav aria-label="Project links" className="flex gap-4">
          <a href="https://github.com/teefisher2k20/faceswap" className="underline-offset-4 hover:text-foreground hover:underline">
            Source
          </a>
          <a href="https://faceswap.dev" className="underline-offset-4 hover:text-foreground hover:underline">
            faceswap.dev
          </a>
        </nav>
      </div>
    </footer>
  );
}

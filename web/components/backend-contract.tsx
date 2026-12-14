const REQUEST_EXAMPLE = `POST {FACESWAP_BACKEND_URL}/swap
Authorization: Bearer {FACESWAP_BACKEND_TOKEN}   # optional
Content-Type: multipart/form-data

source  <image file>   face to insert
target  <image file>   image to edit
model   original | villain | phaze_a | dfl_sae | lightweight

200 OK
Content-Type: image/png | image/jpeg | image/webp
<swapped image bytes>`;

const STEPS = [
  {
    title: "Host a GPU backend",
    body: "Run Faceswap on a GPU machine (a cloud VM or a GPU inference service) using the sample server in the repo's backend/ folder, or any HTTP server that implements the endpoint below.",
  },
  {
    title: "Set the environment variables",
    body: "In the Vercel project, set FACESWAP_BACKEND_URL to the backend's https origin, and FACESWAP_BACKEND_TOKEN if it requires a bearer token.",
  },
  {
    title: "Redeploy",
    body: "The status badge switches from mock mode to connected, and swaps are proxied through /api/swap with a 55 second timeout.",
  },
];

export function BackendContract() {
  return (
    <section aria-labelledby="contract-heading" className="border-t border-border">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 md:px-6 lg:grid-cols-2 lg:gap-12">
        <div className="flex flex-col gap-6">
          <h2 id="contract-heading" className="text-xl font-semibold tracking-tight">
            Connecting a real backend
          </h2>
          <ol className="flex flex-col gap-5">
            {STEPS.map((step) => (
              <li key={step.title} className="flex flex-col gap-1">
                <span className="font-medium">{step.title}</span>
                <span className="leading-relaxed text-muted">{step.body}</span>
              </li>
            ))}
          </ol>
        </div>
        <pre className="overflow-x-auto rounded-md bg-foreground p-5 font-mono text-xs leading-relaxed text-primary-foreground">
          <code>{REQUEST_EXAMPLE}</code>
        </pre>
      </div>
    </section>
  );
}

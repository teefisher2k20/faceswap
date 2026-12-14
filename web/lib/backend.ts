import "server-only";

export type BackendConfig = {
  swapUrl: string;
  token: string | undefined;
};

export function getBackendConfig(): BackendConfig | null {
  const raw = process.env.FACESWAP_BACKEND_URL?.trim();
  if (!raw) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    console.error("[faceswap-web] FACESWAP_BACKEND_URL is not a valid URL");
    return null;
  }

  const isLocal = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) {
    console.error("[faceswap-web] FACESWAP_BACKEND_URL must use https");
    return null;
  }

  return {
    swapUrl: new URL("swap", url.href.endsWith("/") ? url.href : `${url.href}/`).toString(),
    token: process.env.FACESWAP_BACKEND_TOKEN?.trim() || undefined,
  };
}

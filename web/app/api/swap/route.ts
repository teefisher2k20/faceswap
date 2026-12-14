import {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  isSwapModelId,
  type MockSwapResponse,
  type SwapErrorResponse,
} from "@/lib/swap-config";
import { getBackendConfig } from "@/lib/backend";

export const maxDuration = 60;

const BACKEND_TIMEOUT_MS = 55_000;

function errorResponse(error: string, status: number) {
  return Response.json({ error } satisfies SwapErrorResponse, { status });
}

function hasImageSignature(bytes: Uint8Array) {
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const isPng =
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isWebp =
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return isJpeg || isPng || isWebp;
}

async function validateImage(value: FormDataEntryValue | null, field: string) {
  if (!(value instanceof File)) return `Missing ${field} image.`;
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(value.type)) {
    return `${field} image must be JPEG, PNG, or WebP.`;
  }
  if (value.size === 0 || value.size > MAX_IMAGE_BYTES) {
    return `${field} image must be under ${MAX_IMAGE_BYTES / 1024 / 1024} MB.`;
  }
  const header = new Uint8Array(await value.slice(0, 12).arrayBuffer());
  if (!hasImageSignature(header)) return `${field} file is not a valid image.`;
  return null;
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return errorResponse("Expected multipart form data.", 400);
  }

  const source = form.get("source");
  const target = form.get("target");
  const model = form.get("model");

  if (!isSwapModelId(model)) return errorResponse("Unknown model.", 400);
  if (form.get("consent") !== "true") {
    return errorResponse("Confirm you have consent from everyone pictured.", 400);
  }

  const imageError =
    (await validateImage(source, "Source")) ?? (await validateImage(target, "Target"));
  if (imageError) return errorResponse(imageError, 400);

  const backend = getBackendConfig();

  if (!backend) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    return Response.json({
      mode: "mock",
      model,
      message:
        "No GPU backend is configured (FACESWAP_BACKEND_URL), so this is a placeholder. The target image is shown unchanged.",
    } satisfies MockSwapResponse);
  }

  const upstreamForm = new FormData();
  upstreamForm.set("source", source as File);
  upstreamForm.set("target", target as File);
  upstreamForm.set("model", model);

  let upstream: Response;
  try {
    upstream = await fetch(backend.swapUrl, {
      method: "POST",
      body: upstreamForm,
      headers: backend.token ? { Authorization: `Bearer ${backend.token}` } : undefined,
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    return errorResponse(
      timedOut ? "The GPU backend timed out." : "Could not reach the GPU backend.",
      504,
    );
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !(ALLOWED_IMAGE_TYPES as readonly string[]).includes(contentType.split(";")[0])) {
    console.error("[faceswap-web] backend error", upstream.status, contentType);
    return errorResponse(`The GPU backend returned an error (${upstream.status}).`, 502);
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
      "X-Faceswap-Mode": "live",
      "X-Faceswap-Model": model,
    },
  });
}

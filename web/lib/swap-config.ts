export const SWAP_MODELS = [
  { id: "original", label: "Original", note: "Fast, low VRAM baseline" },
  { id: "villain", label: "Villain", note: "High detail, heavy VRAM" },
  { id: "phaze_a", label: "Phaze-A", note: "Configurable, state of the art" },
  { id: "dfl_sae", label: "DFL-SAE", note: "Flexible resolution" },
  { id: "lightweight", label: "Lightweight", note: "For small GPUs" },
] as const;

export type SwapModelId = (typeof SWAP_MODELS)[number]["id"];

export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

// Vercel Functions reject request bodies over 4.5 MB, so both images together stay below that.
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export function isSwapModelId(value: unknown): value is SwapModelId {
  return typeof value === "string" && SWAP_MODELS.some((model) => model.id === value);
}

export type MockSwapResponse = {
  mode: "mock";
  model: SwapModelId;
  message: string;
};

export type SwapErrorResponse = {
  error: string;
};

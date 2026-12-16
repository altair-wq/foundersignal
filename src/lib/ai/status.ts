export interface AiStatus {
  configured: boolean;
  provider: string | null;
  model: string | null;
  /** Human-readable mode label for the UI. */
  mode: "prepared-demo" | "ai-configured";
  message: string;
}

export const PREPARED_DEMO_MESSAGE =
  "Demonstration uses manually annotated sample findings. Source verification runs locally.";

export interface AiStatus {
  configured: boolean;
  provider: string | null;
  model: string | null;
  /** Human-readable mode label for the UI. */
  mode: "prepared-demo" | "ai-configured";
  message: string;
}

export const PREPARED_DEMO_MESSAGE =
  "Demonstration uses prepared sample findings (AI-drafted, author-reviewed). Source verification runs locally.";

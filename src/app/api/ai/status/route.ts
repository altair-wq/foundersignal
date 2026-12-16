import { NextResponse } from "next/server";
import { getAiStatus } from "@/lib/ai/provider";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(getAiStatus());
}

import { NextResponse } from "next/server";
import { getRuntimeStatus } from "@/lib/env/runtime";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const status = getRuntimeStatus(process.env, req.headers.get("host"));
  const format = searchParams.get("format");

  if (format === "shields") {
    const badgeType = searchParams.get("badge");
    const payload =
      badgeType === "deploy"
        ? {
            schemaVersion: 1,
            label: "Deployment",
            message: status.deployed ? "Live" : "Local",
            color: status.deployed ? "10b981" : "71717a",
          }
        : {
            schemaVersion: 1,
            label: "Default Hosted LLM",
            message: status.hostedAvailable
              ? `Live · ${status.hostedProvider}`
              : "Not available yet",
            color: status.hostedAvailable ? "10b981" : "d97706",
          };

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  }

  return NextResponse.json(status, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

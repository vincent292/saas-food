import { timingSafeEqual } from "node:crypto";
import { clinicReactivationPayment } from "@/lib/services/bank-qr.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

async function handle(request: Request) {
  const token = process.env.TEFF_REACTIVATION_TOKEN;
  const authorization = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${token ?? ""}`);
  if (!token || token.length < 32 || authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) {
    return reply({ error: "unauthorized" }, 401);
  }

  try {
    const generate = request.method === "POST";
    return reply(await clinicReactivationPayment(generate, generate || new URL(request.url).searchParams.get("qr") === "1"));
  } catch {
    return reply({ error: "payment-unavailable" }, 503);
  }
}

export const GET = handle;
export const POST = handle;

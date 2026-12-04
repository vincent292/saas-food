import { NextResponse, type NextRequest } from "next/server";
import { canReadPrivateFile, privateFilePath } from "@/lib/services/private-file-access.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ key?: string[] }> }) {
  const path = privateFilePath((await params).key);
  if (!path) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Storage unavailable" }, { status: 503 });
  if (!await canReadPrivateFile(admin, user.id, path, "whatsapp-receipts")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data, error } = await admin.storage.from("whatsapp-payment-receipts").createSignedUrl(path, 5 * 60);
  if (error || !data?.signedUrl) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.redirect(data.signedUrl, { headers: { "Cache-Control": "private, no-store" } });
}

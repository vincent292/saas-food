import { NextResponse, type NextRequest } from "next/server";
import { canReadPrivateFile, privateFilePath } from "@/lib/services/private-file-access.service";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getPrivateFileSignedUrl } from "@/lib/supabase/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, { params }: { params: Promise<{ key?: string[] }> }) {
  const path = privateFilePath((await params).key);
  if (!path) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { data: { user } } = await (await createClient()).auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Storage unavailable" }, { status: 503 });
  if (!await canReadPrivateFile(admin, user.id, path, "private")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const signedUrl = await getPrivateFileSignedUrl(path, {
    downloadFileName: request.nextUrl.searchParams.get("download") === "1" ? path.split("/").pop() : undefined,
  });
  if (!signedUrl) return NextResponse.json({ error: "Storage unavailable" }, { status: 503 });

  return NextResponse.redirect(signedUrl, { headers: { "Cache-Control": "private, no-store" } });
}

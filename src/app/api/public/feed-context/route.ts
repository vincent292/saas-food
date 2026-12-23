import { NextRequest, NextResponse } from "next/server";
import { getFeedWeatherContext } from "@/lib/services/weather-recommendations.service";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const city = searchParams.get("city") ?? undefined;
  const latRaw = searchParams.get("lat");
  const lonRaw = searchParams.get("lon");
  const latitude = latRaw !== null && latRaw !== "" ? Number(latRaw) : undefined;
  const longitude = lonRaw !== null && lonRaw !== "" ? Number(lonRaw) : undefined;

  const context = await getFeedWeatherContext({
    city,
    latitude: typeof latitude === "number" && Number.isFinite(latitude) ? latitude : undefined,
    longitude: typeof longitude === "number" && Number.isFinite(longitude) ? longitude : undefined,
  });

  return NextResponse.json(context, {
    headers: {
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
    },
  });
}

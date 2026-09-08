import { getAvailability } from "@/lib/perfectmind";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const force = new URL(request.url).searchParams.has("refresh");
    const data = await getAvailability(force);
    return Response.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Availability refresh failed", error);
    return Response.json(
      { error: "UBC’s schedule could not be reached. Please try again shortly." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

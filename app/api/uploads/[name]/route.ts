import { NextResponse } from "next/server";
import { readUploadedImage } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ name: string }> },
) {
  const { name } = await context.params;
  const img = await readUploadedImage(name);
  if (!img) {
    return new NextResponse("Not Found", { status: 404 });
  }

  return new NextResponse(new Uint8Array(img.buf), {
    status: 200,
    headers: {
      "Content-Type": img.mime,
      "Content-Length": String(img.buf.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}

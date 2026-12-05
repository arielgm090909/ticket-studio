import { extractBetsFromImage, mapWithConcurrency } from "@/lib/gemini";
import type { ExtractedResult } from "@/lib/types";


const MAX_FILES = 40;

function mimeForFile(file: File): string {
  if (file.type && file.type.startsWith("image/")) return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".avif")) return "image/avif";
  if (name.endsWith(".bmp")) return "image/bmp";
  return "image/jpeg";
}

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const files = form
      .getAll("images")
      .filter((value): value is File => value instanceof File && value.size > 0)
      .slice(0, MAX_FILES);

    if (files.length === 0) {
      return Response.json({ error: "No se recibieron imágenes." }, { status: 400 });
    }

    const items = await Promise.all(
      files.map(async (file, index) => ({
        index,
        source: file.name || `imagen-${index + 1}`,
        mimeType: mimeForFile(file),
        buffer: Buffer.from(await file.arrayBuffer()),
      })),
    );

    const results = await mapWithConcurrency(items, 3, async (item): Promise<ExtractedResult> => {
      const outcome = await extractBetsFromImage(item.buffer, item.mimeType, item.source);
      return {
        index: item.index,
        source: item.source,
        bets: outcome.bets,
        error: outcome.error,
      };
    });

    return Response.json({ results, model: process.env.GEMINI_MODEL });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}


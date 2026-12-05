import fs from "node:fs";
import sharp from "sharp";
import { extractBetsFromImage, mapWithConcurrency } from "@/lib/gemini";
import { inputDir, listImages, mimeForName } from "@/lib/paths";
import type { ExtractedResult } from "@/lib/types";


export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { count?: number };
    const count = Math.min(Math.max(Number(body.count) || 22, 1), 60);
    const dir = inputDir();

    if (!fs.existsSync(dir)) {
      return Response.json(
        { error: `No existe la carpeta de entrada: ${dir}`, inputDir: dir, results: [] },
        { status: 400 },
      );
    }

    const images = listImages(dir).slice(0, count);
    if (images.length === 0) {
      return Response.json({ error: "No hay imágenes en la carpeta de entrada.", results: [] }, { status: 400 });
    }

    const results = await mapWithConcurrency(images, 3, async (image, index): Promise<ExtractedResult> => {
      const buffer = fs.readFileSync(image.fullPath);
      let thumbnail: string | undefined;
      try {
        const thumb = await sharp(buffer)
          .rotate()
          .resize({ width: 240, height: 240, fit: "inside", withoutEnlargement: true })
          .webp({ quality: 72 })
          .toBuffer();
        thumbnail = `data:image/webp;base64,${thumb.toString("base64")}`;
      } catch {
        thumbnail = undefined;
      }

      const outcome = await extractBetsFromImage(buffer, mimeForName(image.name), image.name);
      return {
        index,
        source: image.name,
        thumbnail,
        bets: outcome.bets,
        error: outcome.error,
      };
    });

    return Response.json({ results, inputDir: dir, total: images.length, model: process.env.GEMINI_MODEL });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}


import fs from "node:fs";
import { GEMINI_MODEL } from "@/lib/gemini";
import { inputDir, listImages, nextTicketNumber, outputDir } from "@/lib/paths";


export async function POST() {
  const inDir = inputDir();
  const outDir = outputDir();
  const images = listImages(inDir);
  const next = nextTicketNumber(outDir);
  const existing = fs.existsSync(outDir)
    ? fs.readdirSync(outDir).filter((name) => name.toLowerCase().endsWith(".png")).length
    : 0;

  return Response.json({
    inputDir: inDir,
    outputDir: outDir,
    inputExists: fs.existsSync(inDir),
    outputExists: fs.existsSync(outDir),
    inputCount: images.length,
    outputCount: existing,
    nextNumber: next,
    model: GEMINI_MODEL,
    keyConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
}


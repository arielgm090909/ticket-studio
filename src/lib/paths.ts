import fs from "node:fs";
import path from "node:path";

export function inputDir(): string {
  return process.env.INPUT_DIR || path.join(process.cwd(), "imagenes");
}

export function outputDir(): string {
  return process.env.OUTPUT_DIR || path.join(process.cwd(), "listos");
}

export const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".bmp"]);

export type FolderImage = {
  name: string;
  fullPath: string;
  mtimeMs: number;
  size: number;
};

export function listImages(dir: string): FolderImage[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => {
      const fullPath = path.join(dir, entry.name);
      const stat = fs.statSync(fullPath);
      return { name: entry.name, fullPath, mtimeMs: stat.mtimeMs, size: stat.size };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);
}

export function nextTicketNumber(dir = outputDir()): number {
  if (!fs.existsSync(dir)) return 1;
  let max = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const match = entry.name.match(/^(\d+)\s*-\s*/);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

export function ensureOutputDir(dir = outputDir()): void {
  fs.mkdirSync(dir, { recursive: true });
}

export function findFreeNumber(start: number, used: Set<number>, dir: string): number {
  let n = Math.max(1, Math.floor(start));
  while (used.has(n) || hasTicketWithNumber(dir, n)) n++;
  return n;
}

export function hasTicketWithNumber(dir: string, n: number): boolean {
  if (!fs.existsSync(dir)) return false;
  const prefix = `${n} - `;
  return fs.readdirSync(dir).some((name) => name.startsWith(prefix) && name.toLowerCase().endsWith(".png"));
}

export function mimeForName(name: string): string {
  const ext = path.extname(name).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".avif") return "image/avif";
  if (ext === ".bmp") return "image/bmp";
  return "image/jpeg";
}

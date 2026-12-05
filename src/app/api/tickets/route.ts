import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { mapWithConcurrency } from "@/lib/gemini";
import { renderTicketPng } from "@/lib/render";
import { normalizeBetFields, ticketFileName } from "@/lib/ticket";
import { ensureOutputDir, findFreeNumber, nextTicketNumber, outputDir } from "@/lib/paths";
import type { BetFields } from "@/lib/types";


const MAX_TICKETS = 100;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      bets?: unknown;
      action?: string;
      startNumber?: number;
    };

    const raw = Array.isArray(body.bets) ? body.bets.slice(0, MAX_TICKETS) : [];
    const list = raw.map((item) => normalizeBetFields((item ?? {}) as Record<string, unknown>));
    if (list.length === 0) {
      return Response.json({ error: "No hay apuestas para generar." }, { status: 400 });
    }

    const action = body.action === "save" ? "save" : "zip";
    const dir = outputDir();
    const requestedStart = Number.isFinite(Number(body.startNumber))
      ? Math.max(1, Math.floor(Number(body.startNumber)))
      : nextTicketNumber(dir);

    if (action === "save") ensureOutputDir(dir);

    const used = new Set<number>();
    const jobs = list.map((bet: BetFields, index: number) => {
      const candidate = requestedStart + index;
      const n = action === "save" ? findFreeNumber(candidate, used, dir) : candidate;
      used.add(n);
      return { bet, n, filename: ticketFileName(n, bet) };
    });

    const rendered = await mapWithConcurrency(jobs, 2, async (job) => ({
      ...job,
      png: renderTicketPng(job.bet),
    }));

    if (action === "save") {
      for (const job of rendered) {
        fs.writeFileSync(path.join(dir, job.filename), job.png);
      }
      return Response.json({
        saved: rendered.map((job) => ({ number: job.n, filename: job.filename })),
        outputDir: dir,
      });
    }

    const zip = new JSZip();
    for (const job of rendered) {
      zip.file(job.filename, job.png);
    }
    const zipBuffer = await zip.generateAsync({
      type: "uint8array",
      compression: "STORE",
    });
    const stamp = new Date().toISOString().slice(0, 10);
    const downloadName = `tickets-${stamp}.zip`;

    return new Response(zipBuffer as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${downloadName}"`,
        "Content-Length": String(zipBuffer.byteLength),
        "X-Filename": downloadName,
      },
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}


import sharp from "sharp";
import { mapWithConcurrency } from "@/lib/gemini";
import { renderTicketPng } from "@/lib/render";
import { hasWatermark, normalizeBetFields, ticketFileName } from "@/lib/ticket";
import type { BetFields } from "@/lib/types";


const MAX_PREVIEWS = 80;

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { bets?: unknown; bet?: unknown; full?: boolean };
    const raw = Array.isArray(body.bets)
      ? body.bets
      : body.bet
        ? [body.bet]
        : [];

    const trimmed = raw.slice(0, body.full ? 1 : MAX_PREVIEWS);
    const ids = trimmed.map((item, index) => {
      const record = (item ?? {}) as Record<string, unknown>;
      return typeof record.id === "string" ? record.id : String(index);
    });
    const list = trimmed.map((item) => normalizeBetFields((item ?? {}) as Record<string, unknown>));

    if (list.length === 0) {
      return Response.json({ error: "No hay apuestas para previsualizar." }, { status: 400 });
    }

    if (body.full) {
      const bet = list[0];
      const png = renderTicketPng(bet);
      return Response.json({
        dataUrl: `data:image/png;base64,${png.toString("base64")}`,
        width: 1206,
        height: 1146,
        watermark: hasWatermark(bet),
      });
    }

    const previews = await mapWithConcurrency(list, 2, async (bet: BetFields, index) => {
      const png = renderTicketPng(bet);
      const thumb = await sharp(png)
        .resize({ width: 460, withoutEnlargement: true })
        .webp({ quality: 84 })
        .toBuffer();
      return {
        id: ids[index] ?? String(index),
        dataUrl: `data:image/webp;base64,${thumb.toString("base64")}`,
        filename: ticketFileName(index + 1, bet),
        watermark: hasWatermark(bet),
        width: 1206,
        height: 1146,
      };
    });

    return Response.json({ previews });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}


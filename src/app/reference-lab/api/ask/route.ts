import { NextRequest, NextResponse } from "next/server";
import { aiEnabled, aiJSON } from "@/lib/gemini";
import { countHits } from "@/lib/store";
import { cleanAsk, askSystem, askTurns, askReply, ASK_SCHEMA } from "@/lib/askUstad";

/**
 * POST /reference-lab/api/ask: answers the "Ask Ustad" button in the Reference Lab (see lib/askUstad.ts).
 * Same free AI chain as the AI Guru. Nothing about the student is stored or logged.
 *
 * The Oracle copy of the Reference Lab forwards its questions here through nginx, so they all arrive from the
 * server's one address. ASK_USTAD_RELAY_IPS (comma separated, not a secret) names that address; only for requests
 * from it do we read the student's own address from x-ask-ustad-client, so each student keeps their own limit.
 * Vercel sets x-forwarded-for itself, so a browser cannot pretend to be the relay.
 */
export const maxDuration = 30;

const PER_STUDENT = 15; // questions per minute from one student
const PER_ADDRESS = 400; // ceiling per minute for one address (a whole school lab, or the relay)

const NO_STORE = { "Cache-Control": "no-store" };
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

function addressOf(req: NextRequest) {
  return (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "local";
}
function studentOf(req: NextRequest, address: string) {
  const relays = (process.env.ASK_USTAD_RELAY_IPS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!relays.includes(address)) return address;
  const forwarded = (req.headers.get("x-ask-ustad-client") || "").trim();
  return /^[0-9a-fA-F:.]{3,45}$/.test(forwarded) ? `relay:${forwarded}` : address;
}

export async function POST(req: NextRequest) {
  if (!aiEnabled()) return reply({ error: "Ustad can't answer right now" }, 503);

  const address = addressOf(req);
  const [perStudent, perAddress] = await countHits([`ask-ustad:${studentOf(req, address)}`, `ask-ustad-ip:${address}`]);
  if (perStudent > PER_STUDENT || perAddress > PER_ADDRESS) return reply({ error: "too many questions, try again in a minute" }, 429);

  let r;
  try {
    const text = await req.text();
    if (text.length > 64 * 1024) return reply({ error: "too big" }, 413);
    r = cleanAsk(JSON.parse(text));
  } catch (e: any) {
    return reply({ error: String(e?.message || "bad request") }, 400);
  }

  try {
    const { data, engine } = await aiJSON<any>({ system: askSystem(r), turns: askTurns(r), schema: ASK_SCHEMA, temperature: 0.3, maxTokens: 900 });
    const out = askReply(data);
    console.log(`[ai-usage] ${JSON.stringify({ kind: "ask-ustad", model: engine, lang: r.lang, lab: r.context.lab || "?", ok: !!out })}`);
    if (!out) return reply({ error: "Ustad could not answer" }, 502);
    return reply(out);
  } catch (e: any) {
    console.log(`[ai-usage] ${JSON.stringify({ kind: "ask-ustad", provider: "failed", error: String(e?.message || "").slice(0, 40) })}`);
    return reply({ error: "Ustad could not answer" }, 502);
  }
}

export function GET() {
  return reply({ error: "POST only" }, 405);
}

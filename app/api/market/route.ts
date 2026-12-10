import { QUOTE_BATCH_SIZE, SYMBOL_PATTERN, isRecord } from "../../../lib/calculator";
import type { Quote } from "../../../lib/calculator";
import { createMarket, MarketError } from "../../../lib/market";

const market = createMarket(fetch, process.env.BRAPI_TOKEN);
const limitWindowMs = 60_000;
const upstreamRequestsPerWindow = 45;
let windowStart = 0;
let remaining = upstreamRequestsPerWindow;

function reserve(count: number) {
  if (Date.now() - windowStart >= limitWindowMs) {
    windowStart = Date.now();
    remaining = upstreamRequestsPerWindow;
  }
  if (count > remaining) return false;
  remaining -= count;
  return true;
}

const noStore = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const term = params.get("q")?.trim() ?? "";
  const type = params.get("type");
  if (term.length < 2 || term.length > 64 || (type !== "stock" && type !== "fii")) {
    return Response.json({ message: "Informe um termo e um tipo válidos." }, { status: 400 });
  }
  if (!reserve(1)) return Response.json({ message: "Aguarde e tente novamente." }, { status: 429 });
  try {
    return Response.json({ assets: await market.search(term, type) }, { headers: noStore });
  } catch (error) {
    const status = error instanceof MarketError && error.status === 429 ? 429 : 502;
    return Response.json({ message: "Não foi possível buscar ativos." }, { status });
  }
}

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 2048) return Response.json({ message: "Pedido muito grande." }, { status: 413 });

  const input: unknown = await request.json().catch(() => null);
  const symbols: unknown[] = isRecord(input) && Array.isArray(input.symbols) ? input.symbols : [];
  if (symbols.length < 1 || symbols.length > QUOTE_BATCH_SIZE
    || !symbols.every((symbol): symbol is string => typeof symbol === "string" && SYMBOL_PATTERN.test(symbol))) {
    return Response.json({ message: "Informe símbolos válidos." }, { status: 400 });
  }

  const unique = [...new Set(symbols)];
  if (!reserve(unique.length)) {
    return Response.json({ message: "Aguarde e tente novamente." }, { status: 429 });
  }

  const quotes: Record<string, Quote> = {};
  const failed: string[] = [];
  for (const symbol of unique) {
    if (request.signal.aborted) break;
    try {
      quotes[symbol] = await market.quote(symbol);
    } catch {
      failed.push(symbol);
    }
  }
  return Response.json({ quotes, failed }, { headers: noStore });
}

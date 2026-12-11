import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createMarket } from "../../../../lib/market";
import { collectQuotes, marketDay } from "../../../../lib/portfolio/daily-quotes";

export const maxDuration = 60;

function authorized(header: string | null, secret: string | undefined) {
  if (!header || !secret) return false;
  const actual = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function GET(request: Request) {
  if (!authorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return new Response(null, { status: 401 });
  }
  if (process.env.PORTFOLIO_BRAPI_ENABLED !== "true") return Response.json({ state: "disabled" });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  const token = process.env.BRAPI_TOKEN;
  if (!url || !key || !token) return Response.json({ state: "unconfigured" }, { status: 503 });

  const start = new Date();
  const day = marketDay(start);
  const hour = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", hourCycle: "h23", timeZone: "America/Sao_Paulo",
  }).format(start);
  if (Number(hour) < 19) return Response.json({ state: "before_close" });
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const calendar = await db.from("portfolio_trading_days").select("day").eq("day", day).maybeSingle();
  if (calendar.error) return Response.json({ state: "calendar_unavailable" }, { status: 503 });
  if (!calendar.data) {
    const horizon = await db.from("portfolio_trading_days").select("day").gt("day", day).limit(1);
    if (horizon.error || !horizon.data?.length) {
      return Response.json({ state: "calendar_unavailable" }, { status: 503 });
    }
    return Response.json({ state: "outside_calendar" });
  }

  const lease = new Date(start.getTime() + 65_000).toISOString();
  const claim = await db.rpc("portfolio_claim_run", { p_day: day, p_until: lease });
  if (claim.error) return Response.json({ state: "unavailable" }, { status: 503 });
  if (!claim.data) return Response.json({ state: "busy" });

  let issues: number | null = null;
  try {
    const [active, stored] = await Promise.all([
      db.from("portfolio_instruments").select("symbol,portfolio_positions!inner(quantity)")
        .gt("portfolio_positions.quantity", 0).order("symbol").limit(1000),
      db.from("portfolio_daily_quotes").select("symbol").eq("day", day).limit(1000),
    ]);
    if (active.error || stored.error) throw new Error("Market selection failed");
    const completed = new Set(stored.data.map(({ symbol }) => String(symbol)));
    const symbols = active.data.map(({ symbol }) => String(symbol)).filter((symbol) => !completed.has(symbol));
    const market = createMarket(fetch, token);
    const result = await collectQuotes(day, symbols, market.quote, async (symbol) => {
      const response = await db.rpc("portfolio_reserve_quote", { p_day: day, p_symbol: symbol });
      if (response.error) throw new Error("Reservation failed");
      return response.data === true;
    }, async (symbol, quote) => {
      const response = await db.from("portfolio_daily_quotes").upsert({
        symbol, day, cents: quote.cents, quoted_at: quote.time,
      }, { ignoreDuplicates: true, onConflict: "symbol,day" });
      if (response.error) throw new Error("Quote persistence failed");
    }, () => Date.now() - start.getTime() < 45_000);
    issues = result.failed + result.deferred;
    return Response.json({ state: issues ? "partial" : "complete", ...result }, { status: issues ? 503 : 200 });
  } catch {
    return Response.json({ state: "unavailable" }, { status: 503 });
  } finally {
    const finishedAt = new Date().toISOString();
    await db.from("portfolio_runs")
      .update({ lease_until: finishedAt, finished_at: finishedAt, failed: issues })
      .eq("day", day).eq("lease_until", lease);
  }
}

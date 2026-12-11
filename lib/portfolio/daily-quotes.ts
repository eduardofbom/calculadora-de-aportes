import type { Quote } from "../calculator.ts";

const businessDate = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Sao_Paulo",
});

export function marketDay(date: Date) {
  return businessDate.format(date);
}

export async function collectQuotes(
  day: string,
  symbols: string[],
  getQuote: (symbol: string) => Promise<Quote>,
  reserve: (symbol: string) => Promise<boolean>,
  store: (symbol: string, quote: Quote & { time: string }) => Promise<void>,
  canContinue: () => boolean,
) {
  let saved = 0;
  let failed = 0;
  let deferred = 0;
  const unique = [...new Set(symbols)];
  for (const [index, symbol] of unique.entries()) {
    if (!canContinue() || !await reserve(symbol)) {
      deferred = unique.length - index;
      break;
    }
    try {
      const quote = await getQuote(symbol);
      if (!quote.time || marketDay(new Date(quote.time)) !== day) {
        failed++;
        continue;
      }
      await store(symbol, { ...quote, time: quote.time });
      saved++;
    } catch {
      failed++;
    }
  }
  return { saved, failed, deferred };
}

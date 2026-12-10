import type { Asset, AssetType, Quote } from "./calculator.ts";
import { isRecord } from "./calculator.ts";

const BASE_URL = "https://brapi.dev";
const MAX_WAITING = 24;
const SEARCH_CACHE_SIZE = 100;
const SEARCH_TTL_MS = 60_000;
const quoteDecimal = new Intl.NumberFormat("en-US", {
  useGrouping: false,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export class MarketError extends Error {
  readonly status: number;

  constructor(status: number) {
    super("A consulta ao provedor não foi concluída.");
    this.status = status;
  }
}

class MarketQueue {
  private tail: Promise<void> = Promise.resolve();
  private waiting = 0;

  run<T>(request: () => Promise<T>): Promise<T> {
    if (this.waiting >= MAX_WAITING) return Promise.reject(new MarketError(429));
    this.waiting += 1;
    const result = this.tail.then(request);
    this.tail = result.then(
      () => { this.waiting -= 1; },
      () => { this.waiting -= 1; },
    );
    return result;
  }
}

export function createMarket(fetcher: typeof fetch = fetch, token?: string) {
  const queue = new MarketQueue();
  const searchCache = new Map<string, { expires: number; assets: Asset[] }>();

  async function query(path: string, params: Record<string, string>) {
    const url = new URL(path, BASE_URL);
    url.search = new URLSearchParams(params).toString();
    return queue.run(async () => {
      const response = await fetcher(url, {
        cache: "no-store",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new MarketError(response.status);
      const body: unknown = await response.json();
      if (!isRecord(body) || !Array.isArray(body.results)) throw new MarketError(502);
      const results: unknown[] = body.results;
      return results.filter(isRecord);
    });
  }

  return {
    async search(term: string, type: AssetType): Promise<Asset[]> {
      const key = `${type}:${term.toLocaleLowerCase("pt-BR")}`;
      const cached = searchCache.get(key);
      if (cached && cached.expires > Date.now()) return cached.assets;

      const results = await query("/api/v2/tickers", {
        search: term, limit: "10", type: type === "fii" ? "fund" : "stock",
        ...(type === "fii" ? { subType: "fii" } : {}),
      });

      const assets: Asset[] = [];
      for (const item of results) {
        const matches = type === "fii"
          ? item.assetType === "fund" && item.subType === "fii"
          : item.assetType === "stock";
        if (matches && typeof item.symbol === "string" && /^[A-Z0-9]{4,12}$/.test(item.symbol)) {
          assets.push({ symbol: item.symbol, name: typeof item.name === "string" ? item.name : item.symbol, type });
        }
      }

      searchCache.delete(key);
      if (searchCache.size >= SEARCH_CACHE_SIZE) {
        const oldest = searchCache.keys().next();
        if (!oldest.done) searchCache.delete(oldest.value);
      }
      searchCache.set(key, { expires: Date.now() + SEARCH_TTL_MS, assets });
      return assets;
    },

    async quote(symbol: string): Promise<Quote> {
      const results = await query("/api/v2/stocks/quote", { symbols: symbol });
      const item = results.find((entry) => (entry.requestedSymbol ?? entry.symbol) === symbol);
      const data = item?.data;
      if (!isRecord(data) || data.currency !== "BRL" || typeof data.regularMarketPrice !== "number") {
        throw new MarketError(502);
      }
      const price = data.regularMarketPrice;
      if (!Number.isFinite(price) || price < 0) throw new MarketError(502);
      const cents = Number(quoteDecimal.format(price).replace(".", ""));
      if (!Number.isSafeInteger(cents)) throw new MarketError(502);
      const time = typeof data.regularMarketTime === "string" && Number.isFinite(Date.parse(data.regularMarketTime))
        ? new Date(data.regularMarketTime).toISOString() : null;
      return { cents, time };
    },
  };
}

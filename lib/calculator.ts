export type AssetType = "stock" | "fii";

export interface Asset {
  symbol: string;
  name: string;
  type: AssetType;
}

export interface Quote {
  cents: number;
  time: string | null;
}

export interface Position extends Asset {
  quantity: number;
  quote: Quote | null;
  stale: boolean;
}

export interface Simulation {
  contribution: string;
  positions: Position[];
}

export type Contribution =
  | { state: "empty" | "invalid" }
  | { state: "valid"; cents: bigint };

export const STORAGE_KEY = "calculadora-de-aportes:v1";
export const QUOTE_BATCH_SIZE = 10;
export const SYMBOL_PATTERN = /^[A-Z0-9]{4,12}$/;

export function emptySimulation(): Simulation {
  return { contribution: "", positions: [] };
}

export function parseContribution(input: string): Contribution {
  const value = input.trim();
  if (!value) return { state: "empty" };

  const match = /^(\d+|\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(value)
    ?? /^(\d+)\.(\d{1,2})$/.exec(value);
  if (!match || value.length > 32) return { state: "invalid" };

  const cents = BigInt(match[1].replaceAll(".", "")) * 100n
    + BigInt((match[2] ?? "").padEnd(2, "0"));
  return { state: "valid", cents };
}

export function isQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 0 && quantity <= 100;
}

export function positionTotal(position: Position): bigint | null {
  if (position.quantity === 0) return 0n;
  return position.quote ? BigInt(position.quote.cents) * BigInt(position.quantity) : null;
}

export function summarize(simulation: Simulation) {
  const contribution = parseContribution(simulation.contribution);
  let allocated = 0n;
  let partial = false;
  for (const position of simulation.positions) {
    const total = positionTotal(position);
    if (total === null) partial = true;
    else allocated += total;
  }
  const remaining = contribution.state === "valid" ? contribution.cents - allocated : null;
  return { contribution, allocated, partial, remaining, exceeded: remaining !== null && remaining < 0n };
}

const integerFormat = new Intl.NumberFormat("pt-BR");
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo",
});

export function money(cents: bigint | number): string {
  const amount = BigInt(cents);
  const absolute = amount < 0n ? -amount : amount;
  return `${amount < 0n ? "−" : ""}R$ ${integerFormat.format(absolute / 100n)},${String(absolute % 100n).padStart(2, "0")}`;
}

export function quoteTime(time: string): string {
  return dateFormat.format(new Date(time));
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isQuote(value: unknown): value is Quote {
  return isRecord(value) && typeof value.cents === "number" && Number.isSafeInteger(value.cents)
    && value.cents >= 0 && (value.time === null
      || (typeof value.time === "string" && Number.isFinite(Date.parse(value.time))));
}

export function isAsset(value: unknown): value is Asset {
  return isRecord(value) && typeof value.symbol === "string" && SYMBOL_PATTERN.test(value.symbol)
    && typeof value.name === "string" && (value.type === "stock" || value.type === "fii");
}

export function restoreSimulation(raw: string | null): Simulation {
  if (!raw) return emptySimulation();
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data) || data.version !== 1) return emptySimulation();

    const seen = new Set<string>();
    const positions: Position[] = [];
    const entries: unknown[] = Array.isArray(data.positions) ? data.positions : [];
    for (const item of entries) {
      if (!isRecord(item) || !isAsset(item) || seen.has(item.symbol)
        || typeof item.quantity !== "number" || !isQuantity(item.quantity)) continue;

      positions.push({
        symbol: item.symbol, name: item.name, type: item.type, quantity: item.quantity,
        quote: isQuote(item.quote) ? item.quote : null, stale: item.stale === true,
      });
      seen.add(item.symbol);
    }
    return {
      contribution: typeof data.contribution === "string" ? data.contribution.slice(0, 32) : "",
      positions,
    };
  } catch {
    return emptySimulation();
  }
}

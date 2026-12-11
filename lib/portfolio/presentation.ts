export interface Holding {
  symbol: string;
  name: string;
  kind: "stock" | "fii";
  quantity: number;
  cost: string;
  quote: string | null;
  quoteDay: string | null;
  openingDay: string | null;
}

export interface Operation {
  id: string;
  symbol: string;
  day: string;
  sequence: number;
  kind: "opening" | "buy" | "sell" | "split" | "bonus";
  quantity: number | null;
  price: number | null;
  fee: number;
  numerator: number | null;
  denominator: number | null;
}

export const operationLabels = {
  opening: "Posição inicial", buy: "Compra", sell: "Venda", split: "Desdobramento ou grupamento", bonus: "Bonificação",
};

export function costPrecision(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * 100000000n + BigInt(fraction.padEnd(8, "0"));
}

export function toCents(value: bigint) {
  return (value + 500000n) / 1000000n;
}

export function dateLabel(date: string) {
  return date.split("-").reverse().join("/");
}

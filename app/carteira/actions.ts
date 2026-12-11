"use server";

import { revalidatePath } from "next/cache";
import { googleOwner, sessionClient } from "../../lib/supabase/server";
import { SYMBOL_PATTERN } from "../../lib/calculator";

export interface OperationState {
  status: "idle" | "error" | "saved";
  message: string;
}

export async function saveOperation(_: OperationState, form: FormData): Promise<OperationState> {
  const error = (message: string): OperationState => ({ status: "error", message });
  const client = await sessionClient();
  if (!client || !await googleOwner(client)) return error("Sua sessão expirou. Entre novamente.");

  const read = (key: string) => String(form.get(key) ?? "").trim();
  const id = read("id");
  const mode = read("delete") === "yes" ? "delete" : read("mode");
  if (!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id) || !["create", "edit", "delete"].includes(mode)) {
    return error("Lançamento inválido.");
  }

  let input: Record<string, string | number | null> = { id, mode };
  if (mode !== "delete") {
    const symbol = read("symbol").toUpperCase();
    const kind = read("kind");
    const day = read("day");
    const sequence = read("sequence");
    const quantity = read("quantity");
    const price = read("price").replace(",", ".");
    const fee = read("fee").replace(",", ".") || "0";
    const numerator = read("numerator");
    const denominator = read("denominator");
    if (!SYMBOL_PATTERN.test(symbol) || !["opening", "buy", "sell", "split", "bonus"].includes(kind)
      || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{1,4}$/.test(sequence)) {
      return error("Confira o ticker, a data e a ordem.");
    }
    if (kind === "split") {
      if (!/^[1-9]\d{0,6}$/.test(numerator) || !/^[1-9]\d{0,6}$/.test(denominator)) {
        return error("Informe os dois números inteiros da proporção.");
      }
    } else if (!/^[1-9]\d{0,9}$/.test(quantity) || !/^\d{1,10}(?:\.\d{1,8})?$/.test(price)
      || !/^\d{1,10}(?:\.\d{1,2})?$/.test(fee)) {
      return error("Confira a quantidade, o valor por unidade e as taxas.");
    }

    input = { ...input, symbol, kind, day, sequence: Number(sequence),
      quantity: kind === "split" ? null : Number(quantity),
      price: kind === "split" ? null : price, fee: ["buy", "sell"].includes(kind) ? fee : "0",
      numerator: kind === "split" ? Number(numerator) : null,
      denominator: kind === "split" ? Number(denominator) : null };
  }

  const result = await client.rpc("portfolio_write_operation", { input });
  if (result.error) {
    if (result.error.code === "P0001" && result.error.message.startsWith("VA01 ")) {
      return error(result.error.message.slice(5) + ".");
    }
    if (result.error.code === "23505") return error("Já existe um lançamento desse ativo com a mesma data e ordem.");
    if (result.error.code === "23503") return error("Ticker indisponível no catálogo da carteira.");
    if (result.error.code === "23514" || result.error.code === "22008") return error("Um valor está fora dos limites aceitos.");
    return error("O lançamento não foi salvo. Tente novamente.");
  }
  revalidatePath("/carteira");
  return { status: "saved", message: mode === "delete" ? "Lançamento excluído." : "Lançamento salvo." };
}

export async function searchInstruments(term: string): Promise<{ symbol: string; name: string }[]> {
  const query = term.trim();
  if (!/^[\p{L}\p{N} .&-]{2,64}$/u.test(query)) return [];
  const client = await sessionClient();
  if (!client || !await googleOwner(client)) return [];

  const base = () => client.from("portfolio_instruments").select("symbol,name");
  const [tickers, names] = await Promise.all([
    base().ilike("symbol", `${query}%`).order("symbol").limit(20),
    base().ilike("name", `%${query}%`).order("name").limit(20),
  ]);
  if (tickers.error || names.error) throw new Error("Não foi possível buscar os ativos.");
  return [...new Map([...tickers.data, ...names.data].map((asset) => [asset.symbol, asset])).values()].slice(0, 20);
}

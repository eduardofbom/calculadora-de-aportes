import { SYMBOL_PATTERN } from "../../../../lib/calculator";

export async function GET(_request: Request, { params }: { params: Promise<{ ticker: string }> }) {
  const ticker = (await params).ticker.toUpperCase();
  if (!SYMBOL_PATTERN.test(ticker)) {
    return Response.json({ message: "Ativo não encontrado." }, { status: 404 });
  }
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ message: "Ficha indisponível." }, { status: 503 });
  }
  const { fixturePublicMarket } = await import("../../../../lib/public-market-fixtures");
  const detail = await fixturePublicMarket.asset(ticker);
  if (!detail) {
    return Response.json({ message: "Ativo não encontrado." }, { status: 404 });
  }
  return Response.json({ ...detail, sample: true });
}

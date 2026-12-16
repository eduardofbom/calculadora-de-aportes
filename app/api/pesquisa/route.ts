export async function GET(request: Request) {
  const term = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (term.length < 2 || term.length > 64) {
    return Response.json({ message: "Informe de 2 a 64 caracteres." }, { status: 400 });
  }
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ message: "Pesquisa indisponível." }, { status: 503 });
  }
  const { fixturePublicMarket } = await import("../../../lib/public-market-fixtures");
  const assets = await fixturePublicMarket.search(term);
  return Response.json({ assets, sample: true });
}

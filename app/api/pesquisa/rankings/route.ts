export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return Response.json({ message: "Rankings indisponíveis." }, { status: 503 });
  }
  const { fixturePublicMarket } = await import("../../../../lib/public-market-fixtures");
  const rankings = await fixturePublicMarket.rankings();
  return Response.json({ rankings, sample: true });
}

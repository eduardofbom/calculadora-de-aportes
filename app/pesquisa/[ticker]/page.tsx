import { notFound, redirect } from "next/navigation";
import { SYMBOL_PATTERN } from "../../../lib/calculator";
import { publicAssetPath } from "../../../lib/public-market";
import SiteNavigation from "../../site-navigation";
import AssetDetail from "./asset-detail";

export default async function AssetPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  const symbol = ticker.toUpperCase();
  if (!SYMBOL_PATTERN.test(symbol)) notFound();
  if (ticker !== symbol) redirect(publicAssetPath(symbol));

  return (
    <main className="page">
      <SiteNavigation />
      <AssetDetail key={symbol} symbol={symbol} />
    </main>
  );
}

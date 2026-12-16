import SiteNavigation from "../site-navigation";
import AssetSearch from "./asset-search";

export const metadata = { title: "Pesquisa de ativos | Calculadora de Aportes" };

export default function ResearchPage() {
  return (
    <main className="page">
      <SiteNavigation current="research" />
      <header className="page-header">
        <h1>Pesquisa de ativos</h1>
      </header>
      <AssetSearch />
    </main>
  );
}

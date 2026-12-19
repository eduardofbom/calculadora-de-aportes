import Calculator from "./calculator";
import SiteNavigation from "./site-navigation";

export default function Home() {
  return (
    <main className="page">
      <SiteNavigation current="calculator" />
      <header className="page-header">
        <h1>Calculadora de Aportes</h1>
      </header>
      <Calculator />
    </main>
  );
}

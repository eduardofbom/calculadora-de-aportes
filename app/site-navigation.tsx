import Link from "next/link";

export default function SiteNavigation({ current }: { current?: "calculator" | "research" }) {
  return (
    <nav className="site-navigation" aria-label="Navegação principal">
      <Link href="/" aria-current={current === "calculator" ? "page" : undefined}>Calculadora de Aportes</Link>
      <Link href="/pesquisa" aria-current={current === "research" ? "page" : undefined}>Pesquisa de ativos</Link>
    </nav>
  );
}

import Link from "next/link";
import Calculator from "./calculator";
import { googleOwner, sessionClient } from "../lib/supabase/server";

export default async function Home({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const client = await sessionClient();
  const signedIn = Boolean(await googleOwner(client));
  const { login } = await searchParams;

  return (
    <main className="page">
      <header className="page-header portfolio-navigation">
        <h1>Calculadora de Aportes</h1>
        <Link className="button secondary" href={signedIn ? "/carteira" : "/auth/login"} prefetch={false}>
          {signedIn ? "Minha carteira" : "Entrar com Google"}
        </Link>
      </header>
      {login === "indisponivel" && <p role="alert" className="portfolio-alert">O login ainda não está disponível neste ambiente.</p>}
      {login === "necessario" && <p role="status" className="portfolio-alert">Entre com Google para acessar sua carteira.</p>}
      {login === "falhou" && <p role="alert" className="portfolio-alert">Não foi possível entrar com Google. Tente novamente.</p>}
      <Calculator />
    </main>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { HoldingDetails, OperationButton } from "./controls";
import { money } from "../../lib/calculator";
import { costPrecision, dateLabel, toCents } from "../../lib/portfolio/presentation";
import type { Holding, Operation } from "../../lib/portfolio/presentation";
import { googleOwner, sessionClient } from "../../lib/supabase/server";

export const dynamic = "force-dynamic";

const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 });

export default async function PortfolioPage({ searchParams }: { searchParams: Promise<{ sair?: string }> }) {
  const client = await sessionClient();
  const owner = await googleOwner(client);
  if (!client || !owner) redirect("/?login=necessario");
  const { sair } = await searchParams;

  const [account, snapshot, catalog, history] = await Promise.all([
    client.from("portfolio_accounts").upsert({ owner }, { onConflict: "owner", ignoreDuplicates: true }),
    client.rpc("portfolio_snapshot"),
    client.from("portfolio_instruments").select("symbol,name").order("symbol").limit(20),
    client.from("portfolio_operations").select("id,symbol,day,sequence,kind,quantity,price,fee,numerator,denominator")
      .order("day", { ascending: false }).order("sequence", { ascending: false }).limit(1000),
  ]);

  const failed = account.error || snapshot.error || catalog.error || history.error;
  const data = snapshot.data as { positions: Holding[]; asOf: string | null } | null;
  const positions = data?.positions ?? [];
  const active = positions.filter(({ quantity }) => quantity > 0);
  const market = active.reduce((total, asset) => total + (asset.quote === null ? 0n : BigInt(asset.quote) * BigInt(asset.quantity)), 0n);
  const totalCost = active.reduce((total, asset) => total + costPrecision(asset.cost), 0n);
  const comparableCost = active.reduce((total, asset) => total + (asset.quote === null ? 0n : costPrecision(asset.cost)), 0n);
  const missing = active.some((asset) => asset.quote === null);
  const isStale = (asset: Holding) => Boolean(data?.asOf && asset.quoteDay && asset.quoteDay < data.asOf);
  const stale = active.some(isStale);
  const operations = (history.data ?? []) as Operation[];
  const instruments = catalog.data ?? [];

  return <main className="page portfolio">
    <nav className="portfolio-navigation" aria-label="Navegação da carteira">
      <Link href="/">Calculadora</Link>
      <form action="/auth/logout" method="post"><button className="button reset" type="submit">Sair</button></form>
    </nav>
    {sair === "falhou" && <p role="alert">Não foi possível sair. Tente novamente.</p>}
    <header className="page-header portfolio-navigation">
      <h1>Minha carteira</h1>
      {!failed && <OperationButton label="Novo lançamento" catalog={instruments} />}
    </header>
    {failed ? <section className="portfolio-panel" role="alert">Não foi possível carregar a carteira. Atualize a página para tentar novamente.</section> : <>
      <section className="portfolio-panel">
        <h2>Resumo da carteira</h2>
        <dl className="portfolio-metrics">
          <div><dt>Valor de mercado</dt><dd>{active.length && active.every((asset) => asset.quote === null) ? "—" : money(market)}</dd></div>
          <div><dt>Saldo ao custo</dt><dd>{money(toCents(totalCost))}</dd></div>
          <div><dt>Variação {missing && "(parcial)"}</dt><dd>{comparableCost > 0n ? percent.format((Number(market) * 1000000 - Number(comparableCost)) / Number(comparableCost)) : "—"}</dd></div>
        </dl>
        {data?.asOf && <p>Pregão de referência: {dateLabel(data.asOf)}</p>}
        {missing && <p className="portfolio-alert">Totais parciais. Há ativos sem cotação.</p>}
        {stale && <p className="portfolio-alert">Há ativos com cotações desatualizadas.</p>}
      </section>
      <section className="portfolio-panel">
        <h2>Ativos</h2>
        {!instruments.length && <p role="status">O catálogo ainda não está disponível neste ambiente.</p>}
        {!positions.length ? <div className="empty-state">
          <p>Sua carteira está vazia</p>
          <div className="portfolio-tab-group">
            <OperationButton label="Cadastrar posição inicial" initialKind="opening" catalog={instruments} />
            <OperationButton label="Registrar primeira compra" initialKind="buy" catalog={instruments} />
          </div>
        </div> : <ul className="portfolio-holdings">{positions.map((asset) => {
          const cost = costPrecision(asset.cost);
          const average = asset.quantity ? cost / BigInt(asset.quantity) : null;
          const value = asset.quote === null ? null : BigInt(asset.quote) * BigInt(asset.quantity);
          return <li key={asset.symbol} className="portfolio-holding">
            <HoldingDetails holding={asset} operations={operations.filter((op) => op.symbol === asset.symbol)}>
              <dl className="portfolio-metrics">
                <div><dt>Valor de mercado</dt><dd>{value === null ? "—" : money(value)}</dd></div>
                <div><dt>Saldo ao custo</dt><dd>{money(toCents(cost))}</dd></div>
                <div><dt>Variação</dt><dd>{value !== null && cost > 0n ? percent.format((Number(value) * 1000000 - Number(cost)) / Number(cost)) : "—"}</dd></div>
                <div><dt>Participação {missing && "(parcial)"}</dt><dd>{market > 0n && value !== null ? percent.format(Number(value) / Number(market)) : "—"}</dd></div>
              </dl>
              {asset.openingDay && <p>Histórico anterior a {dateLabel(asset.openingDay)} incompleto.</p>}
              {asset.quoteDay && <p>Última cotação: {dateLabel(asset.quoteDay)}.</p>}
              {isStale(asset) && <p className="portfolio-alert">Cotação desatualizada.</p>}
            </HoldingDetails>
            <div><small>Quantidade</small><strong>{asset.quantity}</strong></div>
            <div><small>Preço médio</small><strong>{average === null ? "—" : money(toCents(average))}</strong></div>
            <div><small>Última cotação</small><strong>{asset.quote === null ? "—" : money(BigInt(asset.quote))}</strong>
              {asset.quoteDay && <small>{dateLabel(asset.quoteDay)}</small>}
              {(asset.quote === null || isStale(asset)) && <small className="portfolio-alert">{asset.quote === null ? "Indisponível" : "Desatualizada"}</small>}
            </div>
          </li>;
        })}</ul>}
      </section>
    </>}
  </main>;
}

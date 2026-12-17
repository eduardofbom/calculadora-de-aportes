import type { PublicAssetType } from "../../../lib/public-market";
import type { PublicDistributionHistory, PublicDistributionType } from "../../../lib/public-distributions";
import { formatMarketReferenceDate } from "../market-format";
import styles from "./distributions.module.css";

const distributionLabels: Record<PublicDistributionType, string> = {
  dividend: "Dividendo",
  jcp: "JCP",
  income: "Rendimento",
  amortization: "Amortização",
};

const unitLabels: Record<PublicAssetType, string> = {
  stock: "ação",
  unit: "unit",
  fii: "cota",
};

const amountFormat = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 20,
});

function MarketDate({ date }: { date: string }) {
  return <time dateTime={date}>{formatMarketReferenceDate(date)}</time>;
}

export default function DistributionHistory({ history, assetType }: {
  history: PublicDistributionHistory | null | undefined;
  assetType: PublicAssetType;
}) {
  return (
    <section className="research-panel" aria-labelledby="distributions-title">
      <h2 id="distributions-title">Histórico de proventos</h2>
      {history ? (
        <>
          <dl className="research-quote">
            <div>
              <dt>Período consultado</dt>
              <dd><MarketDate date={history.coverage.from} /> a <MarketDate date={history.coverage.through} /></dd>
            </div>
            <div>
              <dt>Data de referência</dt>
              <dd><MarketDate date={history.referenceDate} /></dd>
            </div>
            <div>
              <dt>Fonte</dt>
              <dd>{history.source}</dd>
            </div>
          </dl>
          {history.coverage.status === "partial" && <p className="research-message">Cobertura parcial</p>}
          {history.events.length > 0 ? (
            <ul className={styles.payments} role="list">
              {history.events.map((event, index) => (
                <li key={event.id}>
                  <article aria-labelledby={`payment-${index}`}>
                    <div className={styles.paymentHeader}>
                      <h3 id={`payment-${index}`}>{distributionLabels[event.type]}</h3>
                      <p>
                        <strong>{amountFormat.format(event.grossAmountBrlPerUnit)}</strong>
                        <span> brutos por {unitLabels[assetType]}</span>
                      </p>
                    </div>
                    <dl className={`research-quote ${styles.paymentDetails}`}>
                      <div>
                        <dt>Data-com</dt>
                        <dd><MarketDate date={event.recordDate} /></dd>
                      </div>
                      <div>
                        <dt>Pagamento</dt>
                        <dd><MarketDate date={event.paymentDate} /></dd>
                      </div>
                      <div>
                        <dt>Data de referência</dt>
                        <dd><MarketDate date={event.referenceDate} /></dd>
                      </div>
                      <div>
                        <dt>Fonte</dt>
                        <dd>{event.source}</dd>
                      </div>
                    </dl>
                  </article>
                </li>
              ))}
            </ul>
          ) : (
            <p className="research-message">
              {history.coverage.status === "complete"
                ? "Ausência de pagamentos confirmada no período."
                : "Nenhum registro disponível no período consultado."}
            </p>
          )}
        </>
      ) : <p className="research-message">Indisponível</p>}
    </section>
  );
}

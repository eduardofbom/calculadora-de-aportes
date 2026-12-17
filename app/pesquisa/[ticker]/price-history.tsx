import HistoryChart from "./history-chart";
import { money } from "../../../lib/calculator";
import { isPublicPriceHistory } from "../../../lib/public-market";
import type { PublicPriceHistory } from "../../../lib/public-market";
import { formatMarketReferenceDate } from "../market-format";
import styles from "./price-history.module.css";

export default function PriceHistory({ history }: { history?: PublicPriceHistory | null }) {
  const data = isPublicPriceHistory(history) ? history : null;
  return (
    <section className={`research-panel ${styles.panel}`} aria-labelledby="price-history-title">
      <h2 id="price-history-title">Histórico de preços</h2>
      {data && (
        <dl className="research-quote">
          <div>
            <dt>Período</dt>
            <dd>
              <time dateTime={data.period.start}>{formatMarketReferenceDate(data.period.start)}</time>
              {" a "}
              <time dateTime={data.period.end}>{formatMarketReferenceDate(data.period.end)}</time>
            </dd>
          </div>
          <div>
            <dt>Referência</dt>
            <dd><time dateTime={data.referenceDate}>{formatMarketReferenceDate(data.referenceDate)}</time></dd>
          </div>
          <div>
            <dt>Fonte</dt>
            <dd>{data.source}</dd>
          </div>
        </dl>
      )}
      {data && data.points.some(({ closeCents }) => closeCents !== null)
        ? <HistoryChart period={data.period} label="Pregão" format={money}
          points={data.points.map(({ date, closeCents }) => ({ date, value: closeCents }))}
          gapMessage="Alguns pregões têm fechamento indisponível." />
        : <p className="research-message">Indisponível</p>}
    </section>
  );
}

import { useState } from "react";
import { isPublicPriceHistory } from "../../../lib/public-market";
import type { PublicAssetDetail } from "../../../lib/public-market";
import { isPublicReferenceDate } from "../../../lib/public-rankings";
import { formatMarketReferenceDate, formatMarketValue } from "../market-format";
import HistoryChart from "./history-chart";
import styles from "./yield-history.module.css";

const amounts = new Intl.NumberFormat("pt-BR", {
  style: "currency", currency: "BRL", maximumFractionDigits: 8,
});
const units = { stock: "ação", unit: "unit", fii: "cota" };

export default function YieldHistory({ detail }: { detail: PublicAssetDetail }) {
  const [percent, setPercent] = useState(true);
  const { distributions, monthlyYield } = detail;
  const prices = isPublicPriceHistory(detail.priceHistory) ? detail.priceHistory : null;
  const points = Array.isArray(monthlyYield) && monthlyYield.every((point) => isPublicReferenceDate(point?.date))
    ? monthlyYield.map(({ date, amount, ratio }) => {
      const value = percent ? ratio : amount;
      const covered = distributions?.coverage.status === "complete" && (!percent || prices);
      return { date, value: covered && Number.isFinite(value) ? value : null };
    })
    : [];

  return (
    <section className={`research-panel ${styles.panel}`} aria-labelledby="yield-title">
      <h2 id="yield-title">Histórico de Dividend Yield</h2>
      <div className={styles.controls}>
        <p>Mensal · Janela móvel de 12 meses</p>
        <label>Unidade
          <select value={percent ? "percent" : "amount"} onChange={(event) => setPercent(event.target.value === "percent")}>
            <option value="percent">%</option>
            <option value="amount">R$ por {units[detail.asset.type]}</option>
          </select>
        </label>
      </div>
      <dl className="research-quote">
        <div>
          <dt>Fonte dos proventos</dt>
          <dd>{distributions
            ? `${distributions.source} · ${formatMarketReferenceDate(distributions.referenceDate)}`
            : "Indisponível"}</dd>
        </div>
        {percent && <div>
          <dt>Fonte dos fechamentos</dt>
          <dd>{prices ? `${prices.source} · ${formatMarketReferenceDate(prices.referenceDate)}` : "Indisponível"}</dd>
        </div>}
      </dl>
      {points.length > 0
        ? <HistoryChart dotted label="Mês" points={points}
          period={{ start: points[0].date, end: points[points.length - 1].date }}
          format={percent ? (value) => formatMarketValue(value, "percent") : amounts.format}
          gapMessage={percent
            ? "Lacunas indicam cobertura incompleta ou fechamento indisponível."
            : "Lacunas indicam cobertura incompleta de proventos."} />
        : <p className="research-message">Indisponível</p>}
    </section>
  );
}

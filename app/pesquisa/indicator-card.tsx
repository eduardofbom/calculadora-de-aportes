import { useId } from "react";
import { isPublicIndicator } from "../../lib/public-market";
import type { PublicIndicator } from "../../lib/public-market";
import type { PublicRankingMetric } from "../../lib/public-rankings";
import { formatMarketReferenceDate, formatMarketValue } from "./market-format";
import styles from "./rankings.module.css";

export default function IndicatorCard({ title, indicator, format }: {
  title: string;
  indicator: PublicIndicator | null | undefined;
  format: PublicRankingMetric["format"];
}) {
  const headingId = useId();
  const reading = isPublicIndicator(indicator) ? indicator : null;
  return (
    <section className={`research-panel ${styles.indicator}`} aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      <p className="research-price">{reading ? formatMarketValue(reading.value, format) : "Indisponível"}</p>
      <dl className="research-quote">
        <div>
          <dt>Data de referência</dt>
          <dd>{reading
            ? <time dateTime={reading.referenceDate}>{formatMarketReferenceDate(reading.referenceDate)}</time>
            : "Indisponível"}</dd>
        </div>
        <div>
          <dt>Fonte</dt>
          <dd>{reading?.source ?? "Indisponível"}</dd>
        </div>
      </dl>
    </section>
  );
}

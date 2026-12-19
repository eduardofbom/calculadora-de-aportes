import { useId } from "react";
import type { ReactNode } from "react";
import { isPublicIndicator } from "../../lib/public-market";
import type { PublicIndicator, PublicMarketReference } from "../../lib/public-market";
import { isPublicReferenceDate } from "../../lib/public-rankings";
import type { MarketValueFormat } from "./market-format";
import { formatMarketReferenceDate, formatMarketValue } from "./market-format";
import styles from "./rankings.module.css";

export function IndicatorProvenance({ reference }: { reference: PublicMarketReference | null }) {
  return (
    <>
      <div>
        <dt>Data de referência</dt>
        <dd>{reference
          ? <time dateTime={reference.referenceDate}>{formatMarketReferenceDate(reference.referenceDate)}</time>
          : "Indisponível"}</dd>
      </div>
      <div>
        <dt>Fonte</dt>
        <dd>{reference?.source ?? "Indisponível"}</dd>
      </div>
    </>
  );
}

export default function IndicatorCard({
  title, indicator, format, periodStart, closeDate, grouped = false, reference, emptyValue = "Indisponível", children,
}: {
  title: string;
  indicator: PublicIndicator | null | undefined;
  format: MarketValueFormat;
  periodStart?: string;
  closeDate?: string | null;
  grouped?: boolean;
  reference?: PublicMarketReference | null;
  emptyValue?: string;
  children?: ReactNode;
}) {
  const headingId = useId();
  const reading = isPublicIndicator(indicator) ? indicator : null;
  const Heading = grouped ? "h3" : "h2";
  const provenance = !grouped && reference === undefined ? reading : reference;
  return (
    <section className={grouped ? "research-panel" : `research-panel ${styles.indicator}`} aria-labelledby={headingId}>
      <Heading id={headingId}>{title}</Heading>
      <p className="research-price">{reading ? formatMarketValue(reading.value, format) : emptyValue}</p>
      {children}
      {provenance !== undefined && <dl className="research-quote">
        {reading && isPublicReferenceDate(periodStart) && periodStart < reading.referenceDate && (
          <div>
            <dt>Pregão inicial</dt>
            <dd><time dateTime={periodStart}>{formatMarketReferenceDate(periodStart)}</time></dd>
          </div>
        )}
        {isPublicReferenceDate(closeDate) && (
          <div>
            <dt>Data do fechamento</dt>
            <dd><time dateTime={closeDate}>{formatMarketReferenceDate(closeDate)}</time></dd>
          </div>
        )}
        <IndicatorProvenance reference={provenance} />
      </dl>}
    </section>
  );
}

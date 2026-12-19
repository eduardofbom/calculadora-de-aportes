import { useId } from "react";
import type { ReactNode } from "react";
import { isPublicIndicator } from "../../lib/public-market";
import type { PublicIndicator, PublicMarketReference } from "../../lib/public-market";
import { isPublicReferenceDate } from "../../lib/public-dates";
import type { MarketValueFormat } from "./market-format";
import { formatMarketReferenceDate, formatMarketValue } from "./market-format";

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
  title, indicator, format, periodStart, closeDate, reference, emptyValue = "Indisponível", children,
}: {
  title: string;
  indicator: PublicIndicator | null | undefined;
  format: MarketValueFormat;
  periodStart?: string;
  closeDate?: string | null;
  reference?: PublicMarketReference | null;
  emptyValue?: string;
  children?: ReactNode;
}) {
  const headingId = useId();
  const reading = isPublicIndicator(indicator) ? indicator : null;
  return (
    <section className="research-panel" aria-labelledby={headingId}>
      <h3 id={headingId}>{title}</h3>
      <p className="research-price">{reading ? formatMarketValue(reading.value, format) : emptyValue}</p>
      {children}
      {reference !== undefined && <dl className="research-quote">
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
        <IndicatorProvenance reference={reference} />
      </dl>}
    </section>
  );
}

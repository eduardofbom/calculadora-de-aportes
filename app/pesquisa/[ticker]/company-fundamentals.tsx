import type { PublicCompanyFundamentals } from "../../../lib/public-company-fundamentals";
import IndicatorCard from "../indicator-card";
import { formatMarketReferenceDate } from "../market-format";
import styles from "./company-fundamentals.module.css";

const indicators = [
  { key: "priceToEarnings", title: "P/L", format: "multiple" },
  { key: "returnOnEquity", title: "ROE", format: "percent" },
  { key: "netMargin", title: "Margem líquida", format: "percent" },
  { key: "netDebtToEbitda", title: "Dívida líquida/EBITDA", format: "multiple" },
] as const;

export default function CompanyFundamentals({ fundamentals }: {
  fundamentals: PublicCompanyFundamentals | null;
}) {
  return (
    <section className={styles.section} aria-labelledby="company-fundamentals-title">
      <h2 id="company-fundamentals-title">Fundamentos empresariais</h2>
      <dl className="research-quote">
        <div>
          <dt>Setor</dt>
          <dd>{fundamentals?.sector ?? "Indisponível"}</dd>
        </div>
        <div>
          <dt>Data de referência</dt>
          <dd>{fundamentals
            ? <time dateTime={fundamentals.referenceDate}>{formatMarketReferenceDate(fundamentals.referenceDate)}</time>
            : "Indisponível"}</dd>
        </div>
        <div>
          <dt>Fonte</dt>
          <dd>{fundamentals?.source ?? "Indisponível"}</dd>
        </div>
      </dl>
      <div className={styles.cards}>
        {indicators.map(({ key, title, format }) => {
          const value = fundamentals?.[key];
          const indicator = fundamentals && value != null
            ? { value, source: fundamentals.source, referenceDate: fundamentals.referenceDate }
            : null;
          return <IndicatorCard key={key} title={title} indicator={indicator} format={format} grouped />;
        })}
      </div>
    </section>
  );
}

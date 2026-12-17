import type { PublicFiiFundamentals } from "../../../lib/public-market";
import IndicatorCard, { IndicatorProvenance } from "../indicator-card";
import styles from "./fii-fundamentals.module.css";

const indicators = [
  { key: "bookValuePerShare", title: "Valor patrimonial por cota" },
  { key: "netAssets", title: "Patrimônio líquido" },
  { key: "averageDailyLiquidity", title: "Liquidez diária média" },
] as const;

export default function FiiFundamentals({ fundamentals }: {
  fundamentals: PublicFiiFundamentals | null;
}) {
  const segment = fundamentals?.segment ?? null;
  const vacancy = fundamentals?.physicalVacancy;
  const vacancyIndicator = vacancy?.applicability === "applicable" ? vacancy.indicator : null;
  const vacancyStatus = vacancy?.applicability === "not-applicable"
    ? "Não se aplica"
    : vacancy ? "Indisponível" : "Aplicabilidade indisponível";

  return (
    <>
      <section className="research-panel" aria-labelledby="fii-classification-title">
        <h2 id="fii-classification-title">Classificação do fundo</h2>
        <dl className="research-quote">
          <div>
            <dt>Segmento</dt>
            <dd>{segment?.value ?? "Indisponível"}</dd>
          </div>
          <IndicatorProvenance reference={segment} />
        </dl>
      </section>
      <section className={styles.section} aria-labelledby="fii-fundamentals-title">
        <h2 id="fii-fundamentals-title">Fundamentos do FII</h2>
        <div className={styles.cards}>
          {indicators.map(({ key, title }) => {
            const indicator = fundamentals?.[key] ?? null;
            return (
              <IndicatorCard key={key} title={title} format="currency" indicator={indicator} reference={indicator} grouped />
            );
          })}
          <IndicatorCard
            title="Vacância física"
            format="percent"
            indicator={vacancyIndicator}
            reference={vacancy?.applicability === "not-applicable" ? vacancy : vacancyIndicator}
            emptyValue={vacancyStatus}
            grouped
          />
        </div>
      </section>
    </>
  );
}

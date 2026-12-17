import { useState } from "react";
import { money } from "../../../lib/calculator";
import { isPublicPriceHistory } from "../../../lib/public-market";
import type { PublicPriceHistory } from "../../../lib/public-market";
import { formatMarketReferenceDate } from "../market-format";
import styles from "./price-history.module.css";

const chartWidth = 640;
const chartHeight = 180;
const inset = 8;

function PriceChart({ history }: { history: PublicPriceHistory }) {
  const { points, period } = history;
  const [selectedIndex, setSelectedIndex] = useState(points.length - 1);
  const selected = points[selectedIndex];
  const selectedDate = formatMarketReferenceDate(selected.date);
  const selectedClose = selected.closeCents === null ? "Indisponível" : money(selected.closeCents);

  const closes = points.flatMap(({ closeCents }) => closeCents === null ? [] : [closeCents]);
  const lowest = Math.min(...closes);
  const highest = Math.max(...closes);
  const start = Date.parse(period.start);
  const duration = Date.parse(period.end) - start;
  function x(date: string) {
    if (duration === 0) return chartWidth / 2;
    return inset + ((Date.parse(date) - start) / duration) * (chartWidth - inset * 2);
  }
  function y(closeCents: number) {
    if (highest === lowest) return chartHeight / 2;
    return chartHeight - inset - ((closeCents - lowest) / (highest - lowest)) * (chartHeight - inset * 2);
  }

  const path = points.map(({ date, closeCents }, index) => {
    if (closeCents === null) return "";
    const command = index === 0 || points[index - 1].closeCents === null ? "M" : "L";
    return `${command}${x(date)} ${y(closeCents)}`;
  }).join(" ");

  return (
    <>
      <div className={styles.readout} aria-live="polite">
        <time dateTime={selected.date}>{selectedDate}</time>
        <strong>{selectedClose}</strong>
      </div>
      <div className={styles.plot}>
        <div className={styles.scale} aria-hidden="true">
          <span>{money(highest)}</span>
          {lowest !== highest && <span>{money(lowest)}</span>}
        </div>
        <svg className={styles.chart} viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          preserveAspectRatio="none" aria-hidden="true">
          {[inset, chartHeight / 2, chartHeight - inset].map((position) => (
            <line className={styles.grid} key={position} x1={inset} y1={position}
              x2={chartWidth - inset} y2={position} />
          ))}
          <line className={styles.cursor} x1={x(selected.date)} y1={inset}
            x2={x(selected.date)} y2={chartHeight - inset} />
          <path className={styles.series} d={path} />
          {points.map(({ date, closeCents }, index) => {
            if (closeCents === null) return null;
            const isolated = points[index - 1]?.closeCents == null && points[index + 1]?.closeCents == null;
            if (index !== selectedIndex && !isolated) return null;
            return <line className={styles.point} key={date} x1={x(date)} y1={y(closeCents)}
              x2={x(date)} y2={y(closeCents)} />;
          })}
        </svg>
      </div>
      {points.length > 1 && (
        <>
          <label htmlFor="price-history-date">Pregão</label>
          <input id="price-history-date" className={styles.slider} type="range"
            min={0} max={points.length - 1} value={selectedIndex}
            aria-valuetext={`${selectedDate}, ${selectedClose}`}
            onChange={(event) => setSelectedIndex(event.currentTarget.valueAsNumber)} />
        </>
      )}
      {closes.length < points.length && (
        <p className="research-message">Alguns pregões têm fechamento indisponível.</p>
      )}
    </>
  );
}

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
        ? <PriceChart history={data} />
        : <p className="research-message">Indisponível</p>}
    </section>
  );
}

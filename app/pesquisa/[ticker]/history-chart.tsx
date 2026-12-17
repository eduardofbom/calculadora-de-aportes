import { useId, useState } from "react";
import { formatMarketReferenceDate } from "../market-format";
import styles from "./price-history.module.css";

const chartWidth = 640;
const chartHeight = 180;
const inset = 8;

export default function HistoryChart({ points, period, format, label, gapMessage, dotted }: {
  points: { date: string; value: number | null }[];
  period: { start: string; end: string };
  format: (value: number) => string;
  label: string;
  gapMessage: string;
  dotted?: boolean;
}) {
  const sliderId = useId();
  const [selectedIndex, setSelectedIndex] = useState(points.length - 1);
  const selected = points[selectedIndex];
  const selectedDate = formatMarketReferenceDate(selected.date);
  const selectedValue = selected.value === null ? "Indisponível" : format(selected.value);

  const values = points.flatMap(({ value }) => value === null ? [] : [value]);
  const lowest = Math.min(...values);
  const highest = Math.max(...values);
  const start = Date.parse(period.start);
  const duration = Date.parse(period.end) - start;
  function x(date: string) {
    if (duration === 0) return chartWidth / 2;
    return inset + ((Date.parse(date) - start) / duration) * (chartWidth - inset * 2);
  }
  function y(value: number) {
    if (highest === lowest) return chartHeight / 2;
    return chartHeight - inset - ((value - lowest) / (highest - lowest)) * (chartHeight - inset * 2);
  }

  const path = points.map(({ date, value }, index) => {
    if (value === null) return "";
    const command = index === 0 || points[index - 1].value === null ? "M" : "L";
    return `${command}${x(date)} ${y(value)}`;
  }).join(" ");

  return (
    <>
      <div className={styles.readout} aria-live="polite">
        <time dateTime={selected.date}>{selectedDate}</time>
        <strong>{selectedValue}</strong>
      </div>
      {values.length > 0 && <div className={styles.plot}>
        <div className={styles.scale} aria-hidden="true">
          <span>{format(highest)}</span>
          {lowest !== highest && <span>{format(lowest)}</span>}
        </div>
        <svg className={styles.chart} viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          preserveAspectRatio="none" aria-hidden="true">
          {[inset, chartHeight / 2, chartHeight - inset].map((position) => (
            <line className={styles.grid} key={position} x1={inset} y1={position}
              x2={chartWidth - inset} y2={position} />
          ))}
          <line className={styles.cursor} x1={x(selected.date)} y1={inset}
            x2={x(selected.date)} y2={chartHeight - inset} />
          <path className={styles.series} d={path} strokeDasharray={dotted ? "1 6" : undefined} />
          {points.map(({ date, value }, index) => {
            if (value === null) return null;
            const isolated = points[index - 1]?.value == null && points[index + 1]?.value == null;
            if (!dotted && index !== selectedIndex && !isolated) return null;
            return <line className={styles.point} key={date} x1={x(date)} y1={y(value)}
              x2={x(date)} y2={y(value)} />;
          })}
        </svg>
      </div>}
      {points.length > 1 && (
        <>
          <label htmlFor={sliderId}>{label}</label>
          <input id={sliderId} className={styles.slider} type="range"
            min={0} max={points.length - 1} value={selectedIndex}
            aria-valuetext={`${selectedDate}, ${selectedValue}`}
            onChange={(event) => setSelectedIndex(event.currentTarget.valueAsNumber)} />
        </>
      )}
      {values.length < points.length && (
        <p className="research-message">{gapMessage}</p>
      )}
    </>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { isRecord } from "../../lib/calculator";
import { isPublicAsset, publicAssetPath } from "../../lib/public-market";
import { isPublicReferenceDate } from "../../lib/public-dates";
import { publicRankingCategories } from "../../lib/public-rankings";
import type { PublicRanking, PublicRankingCategory } from "../../lib/public-rankings";
import { formatMarketReferenceDate, formatMarketValue } from "./market-format";
import styles from "./rankings.module.css";

const categoryNames: Record<PublicRankingCategory, string> = {
  stocks: "Ações (incluindo units)",
  fiis: "FIIs",
};

function isPublicRanking(value: unknown): value is PublicRanking {
  return isRecord(value)
    && (value.category === "stocks" || value.category === "fiis")
    && (value.coverage === "complete" || value.coverage === "partial")
    && typeof value.source === "string" && isPublicReferenceDate(value.referenceDate)
    && isRecord(value.metric) && typeof value.metric.id === "string" && typeof value.metric.title === "string"
    && (value.metric.order === "asc" || value.metric.order === "desc")
    && (value.metric.format === "multiple" || value.metric.format === "percent" || value.metric.format === "currency")
    && (value.metric.period === undefined || typeof value.metric.period === "string")
    && Array.isArray(value.items) && value.items.length <= 5 && value.items.every((item, index) =>
      isRecord(item) && item.position === index + 1 && isPublicAsset(item.asset)
      && typeof item.value === "number" && Number.isFinite(item.value));
}

function RankingList({ ranking }: { ranking: PublicRanking }) {
  const { coverage, items, metric, referenceDate, source } = ranking;
  return (
    <article className="research-panel">
      <h4 className={styles.metricTitle}>{metric.title}</h4>
      <p className={styles.metadata}>
        Referência em <time dateTime={referenceDate}>{formatMarketReferenceDate(referenceDate)}</time>
      </p>
      <p className={styles.metadata}>Fonte {source}</p>
      {metric.period && <p className={styles.metadata}>{metric.period}</p>}
      {coverage === "partial" && <p className={styles.coverage}>Cobertura parcial.</p>}
      {items.length === 0 ? <p className="research-message">Nenhum ativo com dados válidos.</p> : (
        <ol className={styles.items}>
          {items.map(({ position, asset, value }) => (
            <li key={asset.symbol} value={position}>
              <Link href={publicAssetPath(asset.symbol)}>
                <span className={styles.identity}><strong>{asset.symbol}</strong><span>{asset.name}</span></span>
                <strong className={styles.value}>{formatMarketValue(value, metric.format)}</strong>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}

type RankingState =
  | { status: "loading" | "unavailable" }
  | { status: "success"; rankings: PublicRanking[]; sample: boolean };

export default function Rankings() {
  const [state, setState] = useState<RankingState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/pesquisa/rankings", { signal: controller.signal });
        if (!response.ok) throw new Error();
        const body: unknown = await response.json();
        if (!isRecord(body) || !Array.isArray(body.rankings) || !body.rankings.length
          || !body.rankings.every(isPublicRanking)) throw new Error();
        if (!controller.signal.aborted) {
          setState({ status: "success", rankings: body.rankings, sample: body.sample === true });
        }
      } catch {
        if (!controller.signal.aborted) setState({ status: "unavailable" });
      }
    }
    void load();
    return () => controller.abort();
  }, []);

  return (
    <section className={styles.rankings} aria-labelledby="rankings-title">
      <h2 id="rankings-title">Rankings Top 5</h2>
      {state.status === "success" ? (
        <>
          {state.sample && <p className="research-message">Dados fictícios para desenvolvimento.</p>}
          <div className={styles.categories}>
            {publicRankingCategories.map((category) => (
              <section key={category} aria-labelledby={`ranking-${category}`}>
                <h3 id={`ranking-${category}`}>{categoryNames[category]}</h3>
                {state.rankings.filter((ranking) => ranking.category === category).map((ranking) => (
                  <RankingList key={ranking.metric.id} ranking={ranking} />
                ))}
              </section>
            ))}
          </div>
        </>
      ) : (
        <p role="status" className="research-message">
          {state.status === "loading" ? "Carregando rankings…" : "Rankings indisponíveis."}
        </p>
      )}
    </section>
  );
}

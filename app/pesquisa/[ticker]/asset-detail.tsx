"use client";

import { useEffect, useState } from "react";
import { isRecord, money } from "../../../lib/calculator";
import { isPublicReferenceDate } from "../../../lib/public-dates";
import { formatMarketReferenceDate } from "../market-format";
import { readPublicAssetDetail, isPublicIndicator, publicAssetLabels } from "../../../lib/public-market";
import styles from "./indicator-group.module.css";
import type { PublicAssetDetail } from "../../../lib/public-market";
import { dividendYieldMetric } from "../../../lib/public-rankings";
import IndicatorCard from "../indicator-card";
import CompanyFundamentals from "./company-fundamentals";
import YieldHistory from "./yield-history";
import DistributionHistory from "./distribution-history";
import FiiFundamentals from "./fii-fundamentals";
import PriceHistory from "./price-history";

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeZone: "America/Sao_Paulo",
});

type DetailState =
  | { status: "loading" | "not-found" | "unavailable" }
  | { status: "success"; detail: PublicAssetDetail; sample: boolean };

export default function AssetDetail({ symbol }: { symbol: string }) {
  const [state, setState] = useState<DetailState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/pesquisa/${symbol}`, { signal: controller.signal });
        if (response.status === 404) {
          if (!controller.signal.aborted) setState({ status: "not-found" });
          return;
        }
        if (!response.ok) throw new Error();
        const body: unknown = await response.json();
        const detail = readPublicAssetDetail(body, symbol);
        if (!detail) throw new Error();
        if (!controller.signal.aborted) {
          setState({
            status: "success",
            detail,
            sample: isRecord(body) && body.sample === true,
          });
        }
      } catch {
        if (!controller.signal.aborted) setState({ status: "unavailable" });
      }
    }
    void load();
    return () => controller.abort();
  }, [symbol]);

  if (state.status !== "success") {
    return (
      <>
        <header className="page-header"><h1>{symbol}</h1></header>
        <p role="status">
          {state.status === "loading" && "Carregando ficha…"}
          {state.status === "not-found" && "Ativo não encontrado."}
          {state.status === "unavailable" && "Ficha indisponível. Tente novamente mais tarde."}
        </p>
      </>
    );
  }

  const { asset, quote, dividendYield } = state.detail;
  return (
    <>
      <header className="page-header research-heading">
        <h1>{asset.symbol}</h1>
        <p>{asset.name}</p>
        <span className="research-class">{publicAssetLabels[asset.type]}</span>
        {state.sample && <p className="research-message">Dados fictícios para desenvolvimento.</p>}
      </header>
      <section className="research-panel" aria-labelledby="quote-title">
        <h2 id="quote-title">Última cotação</h2>
        <p className="research-price">{quote ? money(quote.cents) : "Indisponível"}</p>
        <dl className="research-quote">
          <div>
            <dt>Data da cotação</dt>
            <dd>
              {quote?.time
                ? <time dateTime={quote.time}>{isPublicReferenceDate(quote.time)
                  ? formatMarketReferenceDate(quote.time) : dateFormat.format(new Date(quote.time))}</time>
                : "Indisponível"}
            </dd>
          </div>
          <div>
            <dt>Fonte</dt>
            <dd>{quote?.source ?? "Indisponível"}</dd>
          </div>
        </dl>
      </section>
      <PriceHistory history={state.detail.priceHistory} />
      <section className={styles.section} aria-labelledby="common-title">
        <h2 id="common-title">Indicadores comuns</h2>
        <div className={styles.cards}>
          <IndicatorCard
            title="Dividend Yield"
            indicator={isPublicIndicator(dividendYield) ? dividendYield : null}
            format={dividendYieldMetric.format}
            reference={dividendYield ?? null}
            closeDate={dividendYield?.closeDate}
          >
            <p className="research-message">{dividendYieldMetric.period}</p>
            <p className="research-message">
              {dividendYield?.coverage === "complete" && "Cobertura completa."}
              {dividendYield?.coverage === "partial" && "Cobertura parcial."}
              {(!dividendYield || dividendYield.coverage === "unavailable") && "Cobertura de proventos indisponível."}
            </p>
          </IndicatorCard>
          <IndicatorCard title="P/VP" indicator={state.detail.priceToBook}
            reference={state.detail.priceToBook ?? null} format="multiple" />
          <IndicatorCard
            title="Valorização em 12 meses"
            indicator={state.detail.priceAppreciation}
            reference={state.detail.priceAppreciation ?? null}
            format="percent"
            periodStart={state.detail.priceAppreciation?.startDate}
          />
          <IndicatorCard title="Valor de mercado" indicator={state.detail.marketCapitalization}
            reference={state.detail.marketCapitalization ?? null} format="currency" />
        </div>
      </section>
      {asset.type === "fii" ? (
        <FiiFundamentals fundamentals={state.detail.fiiFundamentals ?? null} />
      ) : (
        <CompanyFundamentals fundamentals={state.detail.companyFundamentals ?? null} />
      )}
      <DistributionHistory history={state.detail.distributions} assetType={asset.type} />
      <YieldHistory detail={state.detail} />
    </>
  );
}

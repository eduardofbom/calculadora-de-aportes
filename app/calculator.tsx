"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  QUOTE_BATCH_SIZE, STORAGE_KEY, emptySimulation, isAsset, isQuantity, isQuote, isRecord,
  money, parseContribution, positionTotal, quoteTime, restoreSimulation, summarize,
} from "../lib/calculator";
import type { Asset, AssetType, Position, Quote, Simulation } from "../lib/calculator";
import { exportPng } from "../lib/export-png";

type SearchResult = { key: string; assets: Asset[]; error: boolean };
type QuoteStatus = "idle" | "loading" | "success" | "partial" | "failed";

function Help({ label, children }: { label: string; children: string }) {
  return (
    <details className="help">
      <summary aria-label={label}>?</summary>
      <p>{children}</p>
    </details>
  );
}

function AssetRow({
  position, onQuantity, onRemove,
}: {
  position: Position;
  onQuantity: (symbol: string, quantity: number) => void;
  onRemove: (symbol: string) => void;
}) {
  const { symbol, quantity, quote, stale } = position;
  const total = positionTotal(position);

  return (
    <li className="asset-row">
      <div className="asset-identity">
        <strong>{symbol}</strong>
        <span title={position.name}>{position.name}</span>
      </div>
      <div className="asset-price">
        <strong>{quote ? money(quote.cents) : "—"}</strong>
        {quote?.time && <small><time dateTime={quote.time} title="Horário de Brasília">{quoteTime(quote.time)}</time></small>}
        {stale && <small className="stale">{quote ? "Pode estar desatualizada" : "Indisponível"}</small>}
      </div>
      <div className="stepper">
        <button type="button" aria-label={`Diminuir quantidade de ${symbol}`} disabled={quantity === 0}
          onClick={() => onQuantity(symbol, quantity - 1)}>−</button>
        <input aria-label={`Quantidade de ${symbol}`} type="number" min="0" max="100" step="1" inputMode="numeric"
          value={quantity} onChange={(event) => {
            const input = event.currentTarget;
            if (input.validity.badInput) return;
            const value = input.value === "" ? 0 : input.valueAsNumber;
            if (isQuantity(value)) onQuantity(symbol, value);
          }} />
        <button type="button" aria-label={`Aumentar quantidade de ${symbol}`} disabled={quantity === 100}
          onClick={() => onQuantity(symbol, quantity + 1)}>+</button>
      </div>
      <strong className="asset-total">{total === null ? "—" : money(total)}</strong>
      <button type="button" className="remove" aria-label={`Remover ${symbol}`} onClick={() => onRemove(symbol)}>×</button>
    </li>
  );
}

export default function Calculator() {
  const [simulation, setSimulation] = useState<Simulation>(emptySimulation);
  const [storageReady, setStorageReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [type, setType] = useState<AssetType>("stock");
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState<SearchResult | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchRetry, setSearchRetry] = useState(0);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [quoteStatus, setQuoteStatus] = useState<QuoteStatus>("idle");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const quoteRequest = useRef<AbortController | null>(null);
  const removedDuringQuote = useRef(new Set<string>());
  const searchInput = useRef<HTMLInputElement>(null);
  const suggestionId = useId();
  const summary = summarize(simulation);

  const normalizedTerm = term.trim();
  const searchKey = `${type}:${normalizedTerm}:${searchRetry}`;
  const currentSearch = search?.key === searchKey ? search : null;
  const showSuggestions = searchOpen && normalizedTerm.length >= 2;
  const suggestions = currentSearch?.assets ?? [];

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        setSimulation(restoreSimulation(localStorage.getItem(STORAGE_KEY)));
      } catch {
        setStorageError(true);
      }
      setStorageReady(true);
    });
    return () => {
      cancelAnimationFrame(frame);
      quoteRequest.current?.abort();
      quoteRequest.current = null;
    };
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    try {
      if (simulation.contribution || simulation.positions.length) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, ...simulation }));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      const frame = requestAnimationFrame(() => setStorageError(true));
      return () => cancelAnimationFrame(frame);
    }
  }, [simulation, storageReady]);

  useEffect(() => {
    if (!showSuggestions) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: normalizedTerm, type });
        const response = await fetch(`/api/market?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Busca indisponível.");
        const result: unknown = await response.json();
        if (!isRecord(result) || !Array.isArray(result.assets)) throw new Error("Resposta inválida.");
        const assets: unknown[] = result.assets;
        if (!controller.signal.aborted) {
          setSearch({ key: searchKey, assets: assets.filter(isAsset).filter((asset) => asset.type === type), error: false });
        }
      } catch {
        if (!controller.signal.aborted) setSearch({ key: searchKey, assets: [], error: true });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [normalizedTerm, searchKey, showSuggestions, type]);

  function addAsset(asset: Asset) {
    setSimulation((previous) => previous.positions.some((position) => position.symbol === asset.symbol)
      ? previous : {
        ...previous, positions: [...previous.positions, { ...asset, quantity: 0, quote: null, stale: false }],
      });
    setTerm("");
    setSearchOpen(false);
    setActiveIndex(-1);
    searchInput.current?.focus();
  }

  function updateQuantity(symbol: string, quantity: number) {
    if (!isQuantity(quantity)) return;
    setSimulation((previous) => ({
      ...previous, positions: previous.positions.map((position) => position.symbol === symbol ? { ...position, quantity } : position),
    }));
  }

  function removeAsset(symbol: string) {
    if (quoteRequest.current) removedDuringQuote.current.add(symbol);
    setSimulation((previous) => ({
      ...previous, positions: previous.positions.filter((position) => position.symbol !== symbol),
    }));
  }

  async function refreshQuotes() {
    const symbols = simulation.positions.map((position) => position.symbol);
    if (!symbols.length || quoteRequest.current) return;

    const controller = new AbortController();
    quoteRequest.current = controller;
    removedDuringQuote.current.clear();
    setQuoteStatus("loading");

    let count = 0;
    try {
      for (let offset = 0; offset < symbols.length; offset += QUOTE_BATCH_SIZE) {
        const batch = symbols.slice(offset, offset + QUOTE_BATCH_SIZE);
        const quotes = new Map<string, Quote>();
        try {
          const response = await fetch("/api/market", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ symbols: batch }), signal: controller.signal,
          });
          if (!response.ok) throw new Error("Cotação indisponível.");
          const payload: unknown = await response.json();
          if (isRecord(payload) && isRecord(payload.quotes)) {
            for (const symbol of batch) {
              const quote = payload.quotes[symbol];
              if (isQuote(quote)) quotes.set(symbol, quote);
            }
          }
        } catch {
          if (controller.signal.aborted) return;
        }
        if (controller.signal.aborted) return;
        const requested = new Set(batch.filter((symbol) => !removedDuringQuote.current.has(symbol)));
        count += [...quotes.keys()].filter((symbol) => requested.has(symbol)).length;
        setSimulation((previous) => ({
          ...previous,
          positions: previous.positions.map((position) => {
            if (!requested.has(position.symbol)) return position;
            const quote = quotes.get(position.symbol);
            return quote ? { ...position, quote, stale: false } : { ...position, stale: true };
          }),
        }));
      }
      const activeCount = symbols.filter((symbol) => !removedDuringQuote.current.has(symbol)).length;
      setQuoteStatus(activeCount === 0 ? "idle" : count >= activeCount ? "success" : count ? "partial" : "failed");
    } finally {
      if (quoteRequest.current === controller) quoteRequest.current = null;
    }
  }

  function reset() {
    quoteRequest.current?.abort();
    quoteRequest.current = null;
    setSimulation(emptySimulation());
    setQuoteStatus("idle");
    setExportError("");
    setTerm("");
    setType("stock");
    setSearchOpen(false);
    setActiveIndex(-1);
  }

  async function download() {
    setExporting(true);
    setExportError("");
    try {
      await exportPng(simulation);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Não foi possível exportar a simulação.");
    } finally {
      setExporting(false);
    }
  }

  const invalidContribution = summary.contribution.state === "invalid";
  const canReset = Boolean(simulation.contribution || simulation.positions.length);
  const canExport = simulation.positions.length > 0 || parseContribution(simulation.contribution).state === "valid";
  const quoteMessage = {
    idle: "",
    loading: "Consultando cotações…",
    success: "Cotações atualizadas.",
    partial: "Algumas cotações não foram atualizadas. Você pode tentar novamente.",
    failed: "Não foi possível atualizar as cotações. Você pode tentar novamente.",
  }[quoteStatus];

  return (
    <section className="calculator" aria-label="Sua simulação">
      <div className="overview">
        <div className="contribution">
          <label htmlFor="contribution">Valor do aporte</label>
          <div className="money-input">
            <span aria-hidden="true">R$</span>
            <input id="contribution" placeholder="0,00" inputMode="decimal" maxLength={32} disabled={!storageReady}
              aria-invalid={invalidContribution} aria-describedby={invalidContribution ? "contribution-error" : undefined}
              value={simulation.contribution} onChange={(event) => {
                const value = event.currentTarget.value;
                setSimulation((previous) => ({ ...previous, contribution: value }));
              }} />
          </div>
          {invalidContribution && <p id="contribution-error" className="error">Digite um valor a partir de zero, com até duas casas decimais.</p>}
        </div>
        <div className="summary" aria-label="Resumo do aporte" aria-live="polite">
          <div className="summary-item">
            <div className="summary-label">
              <span>Total alocado</span>
              <Help label="O que é total alocado?">Soma do valor das unidades escolhidas que já têm cotação.</Help>
            </div>
            <strong>{money(summary.allocated)}</strong>
          </div>
          <div className="summary-item">
            <span className="summary-label">Saldo restante</span>
            <strong className={summary.exceeded ? "error" : ""}>{summary.remaining === null ? "—" : money(summary.remaining)}</strong>
          </div>
          {summary.partial && <p className="summary-note">Valores parciais. Apenas os ativos com cotação foram considerados.</p>}
          {summary.exceeded && <p className="summary-note error">Você ultrapassou o aporte.</p>}
        </div>
      </div>

      <div className="assets">
        <div className="section-head">
          <h2>Ativos</h2>
          <button type="button" className="button primary" disabled={!simulation.positions.length || quoteStatus === "loading"}
            onClick={refreshQuotes}>Atualizar cotações</button>
        </div>
        <div className="search-label">
          <label htmlFor="asset-search">Buscar ativo</label>
          <Help label="O que é um FII?">FII é um fundo de investimento imobiliário negociado na bolsa.</Help>
        </div>
        <div className="search" onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setSearchOpen(false);
            setActiveIndex(-1);
          }
        }}>
          <select aria-label="Tipo de ativo" value={type} onChange={(event) => {
            setType(event.currentTarget.value === "fii" ? "fii" : "stock");
            setSearchOpen(true);
            setActiveIndex(-1);
          }}>
            <option value="stock">Ações</option>
            <option value="fii">FIIs</option>
          </select>
          <input ref={searchInput} id="asset-search" type="search" placeholder="Ticker ou nome" maxLength={64}
            disabled={!storageReady} autoComplete="off" role="combobox" aria-autocomplete="list"
            aria-expanded={showSuggestions && suggestions.length > 0}
            aria-controls={showSuggestions && suggestions.length ? suggestionId : undefined}
            aria-activedescendant={showSuggestions && suggestions[activeIndex] ? `${suggestionId}-${activeIndex}` : undefined}
            value={term} onChange={(event) => {
              setTerm(event.currentTarget.value);
              setSearchOpen(true);
              setActiveIndex(-1);
            }} onFocus={() => setSearchOpen(true)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                setSearchOpen(false);
                setActiveIndex(-1);
              } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                if (!suggestions.length) return;
                event.preventDefault();
                setSearchOpen(true);
                setActiveIndex((index) => event.key === "ArrowDown"
                  ? (index + 1) % suggestions.length
                  : index <= 0 ? suggestions.length - 1 : index - 1);
              } else if (event.key === "Enter" && showSuggestions && suggestions[activeIndex]) {
                event.preventDefault();
                addAsset(suggestions[activeIndex]);
              }
            }} />
          {showSuggestions && <div className="suggestions">
            {!currentSearch && <p role="status">Buscando ativos…</p>}
            {currentSearch?.error && <p role="status">Busca indisponível. <button className="text-button" type="button"
              onClick={() => { setSearchRetry((value) => value + 1); searchInput.current?.focus(); }}>Tentar novamente</button></p>}
            {currentSearch && !currentSearch.error && !suggestions.length && <p role="status">Nenhum ativo encontrado.</p>}
            {suggestions.length > 0 && <ul role="listbox" id={suggestionId} aria-label="Sugestões de ativos">
              {suggestions.map((asset, index) => {
                const added = simulation.positions.some((position) => position.symbol === asset.symbol);
                return <li key={asset.symbol} id={`${suggestionId}-${index}`} role="option"
                  aria-selected={index === activeIndex} aria-disabled={added || undefined}
                  onPointerDown={(event) => event.preventDefault()} onClick={() => { if (!added) addAsset(asset); }}>
                  <strong>{asset.symbol}</strong><span>{asset.name}</span>{added && <small>Adicionado</small>}
                </li>;
              })}
            </ul>}
          </div>}
        </div>

        {simulation.positions.length ? <>
          <div className="list-head" aria-hidden="true">
            <span>Ativo</span><span>Cotação</span><span>Quantidade</span><span>Total</span><span />
          </div>
          <ul className="asset-list" aria-label="Ativos selecionados">
            {simulation.positions.map((position) => <AssetRow key={position.symbol} position={position}
              onQuantity={updateQuantity} onRemove={removeAsset} />)}
          </ul>
        </> : <div className="empty-state">
          <p>Adicione seu primeiro ativo</p>
          <span>Escolha Ações ou FIIs e busque pelo ticker ou nome.</span>
        </div>}

        <p className="market-note">As cotações podem ter atraso de aproximadamente 30 minutos.</p>
        {quoteMessage && <p className={quoteStatus === "failed" || quoteStatus === "partial" ? "market-note error" : "market-note"}
          role="status">{quoteMessage}</p>}
        {storageError && <p className="market-note error" role="status">O navegador não pôde salvar esta simulação.</p>}
      </div>

      <div className="actions">
        <button type="button" className="button secondary" disabled={!canExport || exporting || !storageReady}
          onClick={download}>{exporting ? "Exportando…" : "Exportar PNG"}</button>
        <button type="button" className="button reset" disabled={!canReset || !storageReady} onClick={reset}>Reiniciar</button>
        {exportError && <p className="error" role="alert">{exportError}</p>}
      </div>
    </section>
  );
}

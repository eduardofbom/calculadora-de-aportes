"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { isRecord } from "../../lib/calculator";
import { isPublicAsset, publicAssetLabels, publicAssetPath } from "../../lib/public-market";
import type { PublicAsset } from "../../lib/public-market";

type SearchState =
  | { status: "idle" | "loading" }
  | { status: "error"; message: string }
  | { status: "success"; assets: PublicAsset[]; sample: boolean };

export default function AssetSearch() {
  const pending = useRef<AbortController | null>(null);
  const [state, setState] = useState<SearchState>({ status: "idle" });
  useEffect(() => () => pending.current?.abort(), []);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    pending.current?.abort();
    if (term.length < 2 || term.length > 64) {
      setState({ status: "error", message: "Informe de 2 a 64 caracteres." });
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    setState({ status: "loading" });
    try {
      const params = new URLSearchParams({ q: term });
      const response = await fetch(`/api/pesquisa?${params}`, { signal: controller.signal });
      if (!response.ok) throw new Error();
      const body: unknown = await response.json();
      if (!isRecord(body) || !Array.isArray(body.assets) || !body.assets.every(isPublicAsset)) {
        throw new Error();
      }
      if (!controller.signal.aborted) {
        setState({ status: "success", assets: body.assets, sample: body.sample === true });
      }
    } catch {
      if (!controller.signal.aborted) {
        setState({ status: "error", message: "Pesquisa indisponível. Tente novamente mais tarde." });
      }
    }
  }

  return (
    <section className="research-panel" aria-label="Busca">
      <form role="search" onSubmit={handleSearch}>
        <label htmlFor="research-query">Nome ou ticker</label>
        <div className="research-search">
          <input id="research-query" name="q" type="search" minLength={2} maxLength={64} required />
          <button type="submit" className="button primary">Buscar</button>
        </div>
      </form>
      <div aria-live="polite">
        {state.status === "loading" && <p className="research-message">Buscando ativos…</p>}
        {state.status === "error" && <p className="research-message error">{state.message}</p>}
        {state.status === "success" && (
          <>
            {state.sample && <p className="research-message">Dados fictícios para desenvolvimento.</p>}
            {state.assets.length === 0 ? <p className="research-message">Nenhum ativo encontrado.</p> : (
              <ul className="research-results" aria-label="Resultados da pesquisa">
                {state.assets.map((asset) => (
                  <li key={asset.symbol}>
                    <Link href={publicAssetPath(asset.symbol)}>
                      <strong>{asset.symbol}</strong>
                      <span>{asset.name}</span>
                      <span className="research-class">{publicAssetLabels[asset.type]}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}

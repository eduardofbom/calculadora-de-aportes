"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { saveOperation, searchInstruments } from "./actions";
import type { OperationState } from "./actions";
import type { Holding, Operation } from "../../lib/portfolio/presentation";
import { dateLabel, operationLabels } from "../../lib/portfolio/presentation";

function Dialog({ title, button, children }: { title: string; button: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="button secondary" onClick={() => { setOpen(true); dialog.current?.showModal(); }}>{button}</button>
    <dialog ref={dialog} aria-label={title} className="portfolio-dialog" onClose={() => setOpen(false)}>
      <header className="portfolio-navigation">
        <h2>{title}</h2>
        <button type="button" className="button reset" onClick={() => dialog.current?.close()}>Fechar</button>
      </header>
      {open && children}
    </dialog>
  </>;
}

export function OperationButton({ label, catalog, symbol, initialKind, operation }: {
  label: string; catalog: { symbol: string; name: string }[];
  symbol?: string; initialKind?: Operation["kind"]; operation?: Operation;
}) {
  return <Dialog title={operation ? "Editar lançamento" : "Novo lançamento"} button={label}>
    <OperationForm catalog={catalog} symbol={symbol} initialKind={initialKind} operation={operation} />
  </Dialog>;
}

function OperationForm({ catalog, symbol, initialKind, operation }: {
  catalog: { symbol: string; name: string }[];
  symbol?: string; initialKind?: Operation["kind"]; operation?: Operation;
}) {
  const [kind, setKind] = useState<Operation["kind"]>(operation?.kind ?? initialKind ?? "buy");
  const [id, setId] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; assets: typeof catalog; error: boolean }>();
  const [chosen, setChosen] = useState<{ symbol: string; name: string }>();
  const term = query.trim();
  const matching = found?.query === term ? found : undefined;
  const available = term.length < 2 ? catalog : matching?.assets ?? [];
  const choices = chosen && !available.some((asset) => asset.symbol === chosen.symbol) ? [chosen, ...available] : available;

  useEffect(() => {
    if (term.length < 2) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const assets = await searchInstruments(term);
        if (current) setFound({ query: term, assets, error: false });
      } catch {
        if (current) setFound({ query: term, assets: [], error: true });
      }
    }, 300);
    return () => { current = false; clearTimeout(timer); };
  }, [term]);
  const [result, action, pending] = useActionState<OperationState, FormData>(saveOperation, { status: "idle", message: "" });
  useEffect(() => {
    if (operation) return;
    const frame = requestAnimationFrame(() => setId(crypto.randomUUID()));
    return () => cancelAnimationFrame(frame);
  }, [operation]);

  return <form action={action} className="portfolio-form">
    <input type="hidden" name="mode" value={operation ? "edit" : "create"} />
    <input type="hidden" name="id" value={operation?.id ?? id} />
    {!symbol && !operation && <label>Buscar por ticker ou nome
      <input type="search" maxLength={64} value={query} onChange={(event) => setQuery(event.target.value)} />
    </label>}
    {!symbol && !operation && term.length >= 2 && (matching?.error
      ? <p role="alert">A busca está indisponível.</p>
      : !matching ? <p role="status">Buscando…</p>
      : !available.length && <p role="status">Nenhum ativo encontrado.</p>)}
    <label>Ticker
      {symbol || operation ? <input name="symbol" readOnly value={operation?.symbol ?? symbol} /> :
        <select name="symbol" required value={chosen?.symbol ?? ""}
          onChange={(event) => setChosen(choices.find((asset) => asset.symbol === event.target.value))}>
          <option disabled value="">Escolha um ativo</option>
          {choices.map((asset) => <option key={asset.symbol} value={asset.symbol}>{asset.symbol} — {asset.name}</option>)}
        </select>}
    </label>
    <label>Operação
      <select name="kind" value={kind} onChange={(event) => setKind(event.target.value as Operation["kind"])}>
        {Object.entries(operationLabels).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
      </select>
    </label>
    <label>Data<input name="day" type="date" required defaultValue={operation?.day} /></label>
    <label>Ordem no dia<input name="sequence" type="number" min="0" max="9999" required defaultValue={operation?.sequence ?? 0} /></label>
    {kind === "split" ? <>
      <label>Quantidade após (proporção)<input name="numerator" type="number" min="1" required defaultValue={operation?.numerator ?? ""} /></label>
      <label>Quantidade antes (proporção)<input name="denominator" type="number" min="1" required defaultValue={operation?.denominator ?? ""} /></label>
    </> : <>
      <label>Quantidade<input name="quantity" type="number" min="1" required defaultValue={operation?.quantity ?? ""} /></label>
      <label>{kind === "opening" ? "Preço médio (R$)" : kind === "bonus" ? "Custo unitário informado pelo emissor (R$)" : "Preço unitário (R$)"}
        <input name="price" inputMode="decimal" required defaultValue={operation?.price ?? ""} />
      </label>
      {(kind === "buy" || kind === "sell") && <label>Taxas (R$)<input name="fee" inputMode="decimal" defaultValue={operation?.fee ?? ""} /></label>}
    </>}
    {result.message && <p role={result.status === "error" ? "alert" : "status"}>{result.message}</p>}
    <button type="submit" className="button primary"
      disabled={pending || (!operation && (!id || (!symbol && !chosen))) || (!operation && result.status === "saved")}>Salvar lançamento</button>
    {operation && (confirmed
      ? <button type="submit" name="delete" value="yes" formNoValidate className="button reset" disabled={pending}>Confirmar exclusão</button>
      : <button type="button" className="button reset" onClick={() => setConfirmed(true)}>Excluir lançamento</button>)}
  </form>;
}

export function HoldingDetails({ holding, operations, children }: {
  holding: Holding; operations: Operation[]; children: ReactNode;
}) {
  const [section, setSection] = useState<"summary" | "operations">("summary");
  return <Dialog title={`${holding.symbol} · ${holding.name}`} button={`Ver ${holding.symbol}`}>
    <div className="portfolio-tab-group">
      <button type="button" aria-pressed={section === "summary"} className="button secondary" onClick={() => setSection("summary")}>Resumo</button>
      <button type="button" aria-pressed={section === "operations"} className="button secondary" onClick={() => setSection("operations")}>Operações</button>
    </div>
    {section === "summary" ? children : <ul className="portfolio-history">
      {operations.map((operation) => <li key={operation.id}>
        <span>{dateLabel(operation.day)} · {operationLabels[operation.kind]}{operation.quantity ? ` · ${operation.quantity} un.` : ""}</span>
        <OperationButton label="Editar" catalog={[]} operation={operation} />
      </li>)}
    </ul>}
    <OperationButton label="Novo lançamento" catalog={[]} symbol={holding.symbol} />
  </Dialog>;
}

import { money, positionTotal, quoteTime, summarize } from "./calculator";
import type { Simulation } from "./calculator";

const WIDTH = 960;
const ROW = 68;
const INK = "#233529";
const MUTED = "#546458";

export async function exportPng(simulation: Simulation): Promise<void> {
  const summary = summarize(simulation);
  const notes = [
    summary.partial ? "Valores parciais: somente ativos com cotação." : "",
    summary.exceeded ? "Você ultrapassou o aporte." : "",
    simulation.positions.some((position) => position.stale) ? "* Cotação possivelmente desatualizada." : "",
  ].filter(Boolean);
  const listHeight = Math.max(1, simulation.positions.length) * ROW;
  const height = 300 + listHeight + notes.length * 28;
  const scale = Math.min(2, 12000 / height, Math.sqrt(12_000_000 / (WIDTH * height)));
  if (scale < 0.75) throw new Error("A lista é grande demais para uma imagem legível.");

  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(WIDTH * scale);
  canvas.height = Math.ceil(height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Não foi possível gerar a imagem.");

  context.scale(scale, scale);
  context.fillStyle = "#f6f3e9";
  context.fillRect(0, 0, WIDTH, height);
  context.fillStyle = "#fffdf8";
  context.beginPath();
  context.roundRect(32, 32, WIDTH - 64, height - 64, 24);
  context.fill();

  function text(value: string, x: number, y: number, size: number, color = INK, bold = false, maxWidth?: number) {
    if (!context) return;
    context.font = `${bold ? 700 : 400} ${size}px system-ui, sans-serif`;
    context.fillStyle = color;
    context.fillText(value, x, y, maxWidth);
  }

  text("Calculadora de Aportes", 62, 90, 34, INK, true);
  context.fillStyle = "#e8eee3";
  context.beginPath();
  context.roundRect(62, 116, 836, 86, 14);
  context.fill();

  const amounts = [
    ["Aporte", summary.contribution.state === "valid" ? money(summary.contribution.cents) : "—"],
    ["Total alocado", money(summary.allocated)],
    ["Saldo restante", summary.remaining === null ? "—" : money(summary.remaining)],
  ];
  amounts.forEach(([label, value], index) => {
    const x = 82 + index * 272;
    text(label, x, 146, 15, MUTED, true);
    text(value, x, 179, 22, index === 2 && summary.exceeded ? "#982d29" : INK, true, 248);
  });

  text("Ativo", 64, 237, 15, MUTED, true);
  text("Cotação", 340, 237, 15, MUTED, true);
  text("Quantidade", 570, 237, 15, MUTED, true);
  text("Total", 710, 237, 15, MUTED, true);

  simulation.positions.forEach((position, index) => {
    const top = 253 + index * ROW;
    context.fillStyle = "#e1e6dc";
    context.fillRect(62, top, 836, 1);
    text(position.symbol, 64, top + 26, 19, INK, true);
    text(position.name, 64, top + 48, 14, MUTED, false, 245);
    text(position.quote ? money(position.quote.cents) : "Sem cotação", 340, top + 26, 17, INK, true, 205);
    if (position.quote) {
      const caption = [position.quote.time ? quoteTime(position.quote.time) : "", position.stale ? "*" : ""]
        .filter(Boolean).join(" ");
      text(caption, 340, top + 48, 14, MUTED);
    }
    text(String(position.quantity), 570, top + 26, 17);
    const total = positionTotal(position);
    text(total === null ? "—" : money(total), 710, top + 26, 17, INK, true, 185);
  });

  if (!simulation.positions.length) text("Nenhum ativo na simulação.", 64, 278, 17, MUTED);
  notes.forEach((note, index) => text(note, 64, 264 + listHeight + index * 28, 16, MUTED));

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((file) => file ? resolve(file) : reject(new Error("Não foi possível gerar a imagem.")), "image/png");
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "calculadora-de-aportes.png";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

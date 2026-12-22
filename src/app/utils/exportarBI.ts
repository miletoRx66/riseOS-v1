import { toPng } from "html-to-image";
import jsPDF from "jspdf";

/** "rgb(10, 10, 10)" → "#0a0a0a" (o jsPDF só entende hex). */
export function rgbParaHex(cor: string, padrao = "#0a0a0a"): string {
  if (/^#[0-9a-f]{6}$/i.test(cor)) return cor;
  const m = cor.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!m) return padrao;
  return "#" + m.slice(1, 4).map((x) => Math.min(255, Number(x)).toString(16).padStart(2, "0")).join("");
}

/**
 * Gera um PDF (A4 paisagem) com o que está na tela dentro de `no`.
 * Elementos marcados com data-sem-pdf ficam de fora (botões, seletor).
 * Conteúdo mais alto que a página é dividido em várias páginas.
 */
export async function exportarBIEmPDF(no: HTMLElement, titulo: string, arquivo: string): Promise<void> {
  const fundo = rgbParaHex(getComputedStyle(document.body).backgroundColor);
  const largura = no.scrollWidth;
  const altura = no.scrollHeight;

  // Safari não desenha canvas acima de ~16,7 milhões de pixels: reduz a nitidez em páginas muito grandes
  const pixelRatio = Math.max(0.75, Math.min(2, Math.sqrt(15_000_000 / Math.max(1, largura * altura))));
  const png = await toPng(no, {
    pixelRatio,
    backgroundColor: fundo,
    width: largura,
    height: altura,
    cacheBust: true,
    filter: (el) => !(el instanceof HTMLElement && el.dataset.semPdf !== undefined),
  });

  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  const margem = 24;
  const rodape = 18;
  const w = pw - margem * 2;
  const h = (altura / largura) * w;
  const util = ph - margem * 2 - rodape;
  const paginas = Math.max(1, Math.ceil(h / util));
  const gerado = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

  for (let i = 0; i < paginas; i++) {
    if (i > 0) pdf.addPage();
    pdf.setFillColor(fundo);
    pdf.rect(0, 0, pw, ph, "F");
    // a mesma imagem deslocada para cima mostra a próxima "fatia"
    pdf.addImage(png, "PNG", margem, margem - i * util, w, h, undefined, "FAST");
    // cobre o que vazou nas margens de cima e de baixo
    pdf.setFillColor(fundo);
    pdf.rect(0, 0, pw, margem, "F");
    pdf.rect(0, ph - margem - rodape, pw, margem + rodape, "F");
    pdf.setFontSize(8);
    pdf.setTextColor(140, 140, 140);
    pdf.text(`RiseOS · ${titulo} · gerado em ${gerado}`, margem, ph - margem + 4);
    pdf.text(`${i + 1}/${paginas}`, pw - margem, ph - margem + 4, { align: "right" });
  }
  pdf.save(arquivo);
}

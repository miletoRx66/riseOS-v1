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
 * Onde cortar as páginas: fatias de até `alturaPagina` px, recuando o corte para
 * antes de qualquer bloco que ficaria partido (desde que o bloco caiba numa página).
 */
export function cortesDePagina(
  alturaTotal: number,
  alturaPagina: number,
  blocos: { top: number; bottom: number }[],
  folga = 12,
): [number, number][] {
  const cortes: [number, number][] = [];
  let inicio = 0;
  while (inicio < alturaTotal - 1) {
    let fim = Math.min(alturaTotal, inicio + alturaPagina);
    if (fim < alturaTotal) {
      const partidos = blocos.filter((b) => b.top < fim && b.bottom > fim && b.top > inicio + 1 && b.bottom - b.top <= alturaPagina);
      if (partidos.length) {
        const novoFim = Math.min(...partidos.map((b) => b.top)) - folga;
        if (novoFim > inicio + alturaPagina * 0.25) fim = novoFim;
      }
    }
    cortes.push([inicio, fim]);
    inicio = fim;
  }
  return cortes.length ? cortes : [[0, alturaTotal]];
}

const paraDataUrl = (b: Blob) =>
  new Promise<string>((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = erro;
    r.readAsDataURL(b);
  });

/**
 * CSS das fontes do Google com os arquivos embutidos (data: URLs), só os subconjuntos latinos.
 * Sem isso a imagem sai com fonte substituta, mais larga, e os textos quebram e se sobrepõem.
 */
async function cssDasFontes(): Promise<string | undefined> {
  const links = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]')];
  if (!links.length) return undefined;
  const arquivos = new Map<string, string>();
  const partes: string[] = [];
  for (const link of links) {
    const css = await (await fetch(link.href)).text();
    const blocos = css
      .split("/*")
      .filter((b) => /^\s*latin(-ext)?\s*\*\//.test(b))
      .map((b) => b.slice(b.indexOf("*/") + 2));
    for (let bloco of blocos) {
      for (const url of new Set(bloco.match(/https:\/\/[^)'"\s]+/g) ?? [])) {
        if (!arquivos.has(url)) arquivos.set(url, await paraDataUrl(await (await fetch(url)).blob()));
        bloco = bloco.split(url).join(arquivos.get(url)!);
      }
      partes.push(bloco);
    }
  }
  return partes.join("\n");
}

/**
 * Gera um PDF (A4 paisagem) com o que está na tela dentro de `no`.
 * Elementos com data-sem-pdf ficam de fora (botões, seletor). As páginas são
 * cortadas entre os blocos (cartões e painéis), nunca no meio deles.
 */
export async function exportarBIEmPDF(no: HTMLElement, titulo: string, arquivo: string): Promise<void> {
  await document.fonts.ready;
  const fundo = rgbParaHex(getComputedStyle(document.body).backgroundColor);
  const largura = no.scrollWidth;
  const altura = no.scrollHeight;

  const topoNo = no.getBoundingClientRect().top;
  const blocos = [...no.querySelectorAll<HTMLElement>("[data-pdf-bloco], .rounded-\\[14px\\]")]
    .filter((el) => !el.closest("[data-sem-pdf]"))
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top - topoNo, bottom: r.bottom - topoNo };
    });

  let fontEmbedCSS: string | undefined;
  try { fontEmbedCSS = await cssDasFontes(); } catch { fontEmbedCSS = undefined; }

  // Safari não desenha canvas acima de ~16,7 milhões de pixels: reduz a nitidez em páginas muito grandes
  const pixelRatio = Math.max(0.75, Math.min(2, Math.sqrt(15_000_000 / Math.max(1, largura * altura))));
  const opcoes = {
    pixelRatio,
    backgroundColor: fundo,
    width: largura,
    height: altura,
    cacheBust: true,
    filter: (el: HTMLElement) => !(el instanceof HTMLElement && el.dataset.semPdf !== undefined),
  };
  let png: string;
  try {
    png = await toPng(no, fontEmbedCSS ? { ...opcoes, fontEmbedCSS } : opcoes);
  } catch (e) {
    if (!fontEmbedCSS) throw e;
    png = await toPng(no, opcoes); // sem as fontes embutidas, mas o PDF sai
  }

  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  const margem = 24;
  const rodape = 18;
  const w = pw - margem * 2;
  const escala = w / largura; // pt por px
  const h = altura * escala;
  const util = ph - margem * 2 - rodape;
  const cortes = cortesDePagina(altura, util / escala, blocos);
  const gerado = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

  cortes.forEach(([inicio, fim], i) => {
    if (i > 0) pdf.addPage();
    pdf.setFillColor(fundo);
    pdf.rect(0, 0, pw, ph, "F");
    // a mesma imagem deslocada para cima mostra a fatia desta página
    pdf.addImage(png, "PNG", margem, margem - inicio * escala, w, h, undefined, "FAST");
    // cobre o que passou da fatia (em cima e embaixo)
    pdf.setFillColor(fundo);
    pdf.rect(0, 0, pw, margem, "F");
    pdf.rect(0, margem + (fim - inicio) * escala, pw, ph, "F");
    pdf.setFontSize(8);
    pdf.setTextColor(140, 140, 140);
    pdf.text(`RiseOS · ${titulo} · gerado em ${gerado}`, margem, ph - margem + 4);
    pdf.text(`${i + 1}/${cortes.length}`, pw - margem, ph - margem + 4, { align: "right" });
  });
  pdf.save(arquivo);
}

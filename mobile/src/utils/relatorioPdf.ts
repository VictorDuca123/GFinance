import * as Print from 'expo-print';
import { Platform } from 'react-native';
import { RelatorioPeriodo } from '../types';
import { formatCurrency, formatDateTime } from './format';
import { MesGrafico } from './relatorio';

interface DadosPdf {
  periodo: string; // "Novembro de 2026"
  relatorio: RelatorioPeriodo;
  /** Total a receber de todos os clientes agora; null se não foi possível consultar. */
  aReceber: number | null;
  meses: MesGrafico[] | null;
}

// O texto vem do próprio app, mas escapar evita que um "<" quebre o documento.
const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function montarHtml({ periodo, relatorio, aReceber, meses }: DadosPdf): string {
  const prejuizo = relatorio.resultado < 0;
  const cartao = (rotulo: string, valor: string, cor: string) =>
    `<div class="cartao" style="border-color:${cor}"><div class="rotulo">${rotulo}</div><div class="valor">${valor}</div></div>`;
  const linhas = (meses ?? [])
    .map((m) => `<tr><td>${esc(m.nome)}</td><td>${formatCurrency(m.entradas)}</td><td>${formatCurrency(m.saidas)}</td>`
      + `<td>${m.lucro < 0 ? 'Prejuízo ' : ''}${formatCurrency(Math.abs(m.lucro))}</td></tr>`)
    .join('');

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<style>
  body { font-family: sans-serif; color: #111111; margin: 32px; }
  h1 { font-size: 26px; margin: 0; } .sub { color: #2A2D31; font-size: 15px; margin: 4px 0 24px; }
  .grade { display: flex; gap: 12px; flex-wrap: wrap; }
  .cartao { flex: 1; min-width: 150px; border: 2px solid; border-radius: 12px; padding: 12px 16px; }
  .rotulo { font-size: 12px; font-weight: 700; letter-spacing: .06em; color: #2A2D31; }
  .valor { font-size: 22px; font-weight: 800; margin-top: 6px; }
  h2 { font-size: 18px; margin: 28px 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { text-align: left; padding: 8px; border-bottom: 1px solid #E1E6DE; }
  th { color: #2A2D31; } td:not(:first-child), th:not(:first-child) { text-align: right; }
  .nota { margin-top: 24px; font-size: 12px; color: #2A2D31; }
</style></head><body>
  <h1>GFinance · Relatório</h1>
  <div class="sub">${esc(periodo)}</div>
  <div class="grade">
    ${cartao('ENTRADAS', formatCurrency(relatorio.totalRecebimentos), '#2A5530')}
    ${cartao('SAÍDAS', formatCurrency(relatorio.totalSaidas), '#C0392B')}
    ${cartao(prejuizo ? 'PREJUÍZO' : 'LUCRO', formatCurrency(Math.abs(relatorio.resultado)), prejuizo ? '#C0392B' : '#2A5530')}
    ${aReceber !== null ? cartao('A RECEBER (HOJE)', formatCurrency(aReceber), '#E9DEB4') : ''}
  </div>
  ${linhas ? `<h2>Últimos 6 meses</h2><table><tr><th>Mês</th><th>Entrou</th><th>Saiu</th><th>Lucro</th></tr>${linhas}</table>` : ''}
  <div class="nota">Gerado em ${formatDateTime(new Date().toISOString())}. Totais do período calculados pelo servidor.</div>
</body></html>`;
}

/** Abre a janela de impressão do Android, onde a pessoa escolhe "Salvar como PDF" ou uma impressora. */
export async function exportarRelatorioPdf(dados: DadosPdf): Promise<void> {
  const html = montarHtml(dados);
  // Na web, o expo-print ignora o HTML e imprime a página inteira do app. Por isso o relatório vai para
  // um quadro invisível (iframe) e só ele é impresso; a janela do navegador permite "Salvar como PDF".
  if (Platform.OS === 'web') {
    imprimirNaWeb(html);
    return;
  }
  await Print.printAsync({ html });
}

function imprimirNaWeb(html: string): void {
  const quadro = document.createElement('iframe');
  quadro.setAttribute('aria-hidden', 'true');
  quadro.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(quadro);
  const doc = quadro.contentDocument;
  const janela = quadro.contentWindow;
  if (!doc || !janela) {
    quadro.remove();
    throw new Error('Não foi possível abrir a impressão.');
  }
  doc.open();
  doc.write(html);
  doc.close();
  janela.focus();
  janela.print();
  // Depois que a janela de impressão fecha, o quadro sai da página.
  setTimeout(() => quadro.remove(), 60000);
}

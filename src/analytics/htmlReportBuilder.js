'use strict';
// «ConcreteBuilder» 2: o MESMO processo de construção (Director), outra representação:
// a página de relatório do AP, onde o professor confronta a prioridade escolhida com a esperada.
const { AnalyticsBuilder } = require('./analyticsBuilder');
const { escapeHtml: esc } = require('../util');

const COR_CSS = { vermelho: '#c62828', laranja: '#ef6c00', amarelo: '#f9a825', verde: '#2e7d32', azul: '#1565c0' };

class HtmlReportBuilder extends AnalyticsBuilder {
  reset(stdID) {
    this._stdID = String(stdID);
    this._resumo = [];
    this._historico = [];
    return this;
  }

  addProgress(concluidos, total) { this._resumo.push(['Casos concluídos', `${concluidos} de ${total}`]); }
  addAccuracy(acertos, concluidos) { this._resumo.push(['Precisão da triagem', concluidos > 0 ? `${Math.round((acertos / concluidos) * 100)}% (${acertos}/${concluidos})` : '-']); }
  addTiming(s) { this._resumo.push(['Tempo médio por caso', `${Math.round(s)} s`]); }
  addTriageErrors(sub, sobre) { this._resumo.push(['Subtriagens / sobretriagens', `${sub} / ${sobre}`]); }
  addCaseHistory(linhas) { this._historico = linhas; }
  // addJustifications e addReportLink: este builder não precisa (as justificações vêm no histórico).

  getResult() {
    const resumo = this._resumo.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
    const pastilha = (cor) => `<span class="cor" style="background:${COR_CSS[cor] || '#666'}">${esc(cor)}</span>`;
    const linhas = this._historico.map((c) => `<tr class="${esc(c.resultado)}"><td>${esc(c.casoId)}</td><td>${pastilha(c.corEscolhida)}</td><td>${pastilha(c.referencia)}</td><td>${esc(c.resultado)}</td><td>${esc(c.segundos)}</td><td>${esc(c.justificacao)}</td></tr>`).join('')
      || '<tr><td colspan="6">Sem tentativas registadas.</td></tr>';
    return `<!DOCTYPE html>
<html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Relatório de triagem: aluno ${esc(this._stdID)}</title>
<style>
 body{font-family:system-ui,sans-serif;margin:1.2rem;color:#1a1a1a}
 table{border-collapse:collapse;margin-bottom:1.2rem}
 th,td{border:1px solid #ccc;padding:.4rem .6rem;text-align:left;font-size:.9rem;vertical-align:top}
 th{background:#f2f2f2}
 .cor{color:#fff;border-radius:3px;padding:.1rem .5rem;font-weight:600}
 tr.subtriagem td:nth-child(4){color:#c62828;font-weight:600}
 tr.sobretriagem td:nth-child(4){color:#ef6c00;font-weight:600}
 tr.acerto td:nth-child(4){color:#2e7d32}
</style></head><body>
<h1>Relatório de triagem (dados de exemplo)</h1>
<p>Aluno Inven!RA: <strong>${esc(this._stdID)}</strong></p>
<table>${resumo}</table>
<table><thead><tr><th>Caso</th><th>Escolhida</th><th>Esperada</th><th>Resultado</th><th>Tempo (s)</th><th>Justificação do aluno</th></tr></thead>
<tbody>${linhas}</tbody></table>
</body></html>`;
  }
}

module.exports = { HtmlReportBuilder };

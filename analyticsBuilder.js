'use strict';
// PADRÃO DE CRIAÇÃO: BUILDER.  Papel: «Builder» (interface IAnalyticsBuilder + IAnalyticsResult).
//
// Um analytics de aluno tem muitas partes (7 quantitativas + 2 qualitativas) que têm de coincidir com o
// catálogo registado, e o mesmo conteúdo é entregue em representações diferentes (JSON para a Inven!RA,
// HTML para o relatório do professor). O Builder separa o PROCESSO de construção (Director) da REPRESENTAÇÃO.
//
// Os passos têm implementação vazia por omissão: cada ConcreteBuilder redefine só os que lhe interessam.
class AnalyticsBuilder {
  // --- IAnalyticsBuilder: passos de construção (chamados pelo Director) ---
  reset(/* stdID */) { throw new Error('reset() não implementado'); }
  addProgress(/* concluidos, total */) {}
  addAccuracy(/* acertos, concluidos */) {}
  addTiming(/* tempoMedioSegundos */) {}
  addTriageErrors(/* subtriagens, sobretriagens */) {}
  addJustifications(/* [{ casoId, texto }] */) {}
  addCaseHistory(/* [{ casoId, corEscolhida, referencia, resultado, segundos, justificacao }] */) {}
  addReportLink(/* url */) {}

  // --- IAnalyticsResult: obtenção do produto (chamada pelo cliente, depois do Director) ---
  getResult() { throw new Error('getResult() não implementado'); }
}

module.exports = { AnalyticsBuilder };

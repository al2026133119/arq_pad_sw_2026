'use strict';
// «Director» do padrão Builder: conhece a SEQUÊNCIA de construção de um analytics de aluno,
// mas não sabe qual a representação produzida (isso é decidido pelo ConcreteBuilder recebido).
class AnalyticsDirector {
  // resultado: StudentResult calculado pelo Evaluator (ver validationAnalyticsEngine.js)
  construct(builder, resultado) {
    builder.reset(resultado.stdID);
    builder.addProgress(resultado.concluidos, resultado.totalCasos);
    builder.addAccuracy(resultado.acertos, resultado.concluidos);
    builder.addTiming(resultado.tempoMedio);
    builder.addTriageErrors(resultado.subtriagens, resultado.sobretriagens);
    builder.addJustifications(resultado.casos.map((c) => ({ casoId: c.casoId, texto: c.justificacao })));
    builder.addCaseHistory(resultado.casos);
    builder.addReportLink(resultado.reportUrl);
  }
}

module.exports = { AnalyticsDirector };

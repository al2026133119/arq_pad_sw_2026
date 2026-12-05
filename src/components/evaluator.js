'use strict';
// Subcomponente Evaluator do ValidationAnalyticsEngine. Porto fornecido: pEval (IEvaluation).
// Porto requerido: rRepo (IRepository) -> ligado ao porto p4 do Repository.
const { URGENCIA, ehCorValida, classificar } = require('../domain/manchester');

class Evaluator {
  constructor(repository) { this._repo = repository; }

  // Avalia uma escolha: FetchReferencePriorityMsg(case_id) -> compara -> acerto | subtriagem | sobretriagem
  evaluate(casoId, corEscolhida) {
    if (!ehCorValida(corEscolhida)) throw new TypeError(`Cor inválida: ${corEscolhida} (válidas: ${Object.keys(URGENCIA).join(', ')})`);
    const referencia = this._repo.fetchReferencePriority(casoId);
    if (referencia === null) throw new RangeError(`Caso desconhecido: ${casoId}`);
    return { referencia, resultado: classificar(corEscolhida, referencia) };
  }

  // Consolida as tentativas de um aluno num StudentResult (entrada do Director).
  summarize(stdID, tentativas, totalCasos) {
    const casos = tentativas.map((t) => ({ ...t, ...this.evaluate(t.casoId, t.corEscolhida) }));
    const concluidos = casos.length;
    const contar = (r) => casos.filter((c) => c.resultado === r).length;
    return {
      stdID: String(stdID),
      totalCasos,
      concluidos,
      acertos: contar('acerto'),
      subtriagens: contar('subtriagem'),
      sobretriagens: contar('sobretriagem'),
      tempoMedio: concluidos ? casos.reduce((s, c) => s + c.segundos, 0) / concluidos : 0,
      casos,
    };
  }
}

module.exports = { Evaluator };

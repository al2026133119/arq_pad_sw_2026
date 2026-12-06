'use strict';


const { escapeHtml: esc, CASOS, TENTATIVAS, classificar } = require('./dados');


// ===== Repository =====

class Repository {
  constructor({ casos = CASOS, tentativas = TENTATIVAS } = {}) {
    this._casos = casos;
    this._tentativas = tentativas;
    this._instancias = new Set();
  }

  saveInstance(activityID) { this._instancias.add(activityID); }
  listCaseIds() { return Object.keys(this._casos); }
  fetchReferencePriority(caseId) { return this._casos[caseId]?.referencia ?? null; }
  fetchStudentAttempts() { return this._tentativas; }
}


// ===== ConfigurationManager =====

class ConfigurationManager {
  constructor(repository) { this._repo = repository; }

  getJsonParams() {
    return ['casos_clinicos', 'tempo_limite', 'criterio_validacao'].map((name) => ({ name, type: 'text/plain' }));
  }

  getConfigPage() {
    const casos = this._repo.listCaseIds();
    const checks = casos.map((c) => `<label><input type="checkbox" class="caso" value="${esc(c)}" checked> ${esc(c)}</label>`).join(' ');
    return `<!DOCTYPE html>
<html lang="pt"><head><meta charset="utf-8"><title>Triagem de Urgência Hospitalar: Configuração</title></head>
<body style="font-family:system-ui,sans-serif;margin:1rem">
<h1>Triagem de Urgência Hospitalar (treino de decisão clínica com recurso ao protocolo de Manchester)</h1>

<p><b>Casos clínicos da sessão</b><br>${checks}</p>
<input type="hidden" id="casos_clinicos" name="casos_clinicos" value="${esc(casos.join(';'))}">

<p><label for="tempo_limite"><b>Tempo limite por caso (segundos)</b></label><br>
<input type="number" id="tempo_limite" name="tempo_limite" min="10" max="3600" step="10" value="300"></p>

<p><label for="criterio_validacao"><b>Critério de validação</b></label><br>
<select id="criterio_validacao" name="criterio_validacao">
  <option value="prioridade" selected>prioridade (só conta a cor atribuída)</option>
  <option value="prioridade+justificacao">prioridade + justificação clínica obrigatória</option>
</select></p>

<script>
var campo = document.getElementById('casos_clinicos');
var checks = document.querySelectorAll('input.caso');
function atualizar() {
  var v = [];
  for (var i = 0; i < checks.length; i++) { if (checks[i].checked) v.push(checks[i].value); }
  campo.value = v.join(';');
}
for (var i = 0; i < checks.length; i++) { checks[i].addEventListener('change', atualizar); }
</script>
</body></html>`;
  }
}


// ===== ExecutionManager =====

class ExecutionManager {
  constructor(repository) { this._repo = repository; }

  deploy(activityID, baseUrl) {
    this._repo.saveInstance(activityID);
    return `${baseUrl}/triurghosp/atividade?id=${encodeURIComponent(activityID)}`;
  }
}


// ===== Evaluator =====

class Evaluator {
  constructor(repository) { this._repo = repository; }

  evaluate(casoId, corEscolhida) {
    const referencia = this._repo.fetchReferencePriority(casoId);
    return { referencia, resultado: classificar(corEscolhida, referencia) };
  }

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


module.exports = { Repository, ConfigurationManager, ExecutionManager, Evaluator };


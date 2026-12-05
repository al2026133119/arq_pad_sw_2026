'use strict';
// Componentes da arquitetura interna do AP: Repository, ConfigurationManager, ExecutionManager e Evaluator.
const { escapeHtml, CASOS, TENTATIVAS, URGENCIA, ehCorValida, classificar } = require('./dados');
const esc = escapeHtml;

// ===== Repository =====
// Componente Repository. Porto fornecido: pRepo (interface IRepository).
// Clientes (cada ligação é um porto interno da arquitetura):
//   p1 ConfigurationManager -> Repository   SaveConfigurationMsg      (não usado nesta fase: a Inven!RA guarda a configuração)
//   p2 ExecutionManager     -> Repository   SaveInstanceMsg, FetchClinicalCaseMsg, SaveStudentAttemptMsg
//   p4 ValidationAnalyticsEngine -> Repository   FetchReferencePriorityMsg, FetchStudentAttemptsMsg, SaveAnalyticsMsg
// Armazenamento em memória, com os dados de exemplo.


const MAX_INSTANCIAS = 10000; // limite de memória num serviço público

class Repository {
  constructor({ casos = CASOS, tentativas = TENTATIVAS } = {}) {
    this._casos = casos;
    this._tentativas = tentativas;
    this._instancias = new Map(); // activityID -> { criadaEm }
    this._analyticsGuardados = new Map();
  }

  // --- p2 ---
  saveInstance(activityID) {
    if (!this._instancias.has(activityID)) {
      if (this._instancias.size >= MAX_INSTANCIAS) {
        this._instancias.delete(this._instancias.keys().next().value); // remove a mais antiga
      }
      this._instancias.set(activityID, { criadaEm: new Date().toISOString() });
    }
    return this._instancias.get(activityID);
  }

  hasInstance(activityID) { return this._instancias.has(activityID); }

  // FetchClinicalCaseMsg(case_id): sintomas e sinais vitais, SEM a prioridade de referência
  fetchClinicalCase(caseId) {
    const c = this._casos[caseId];
    return c ? { id: caseId, sintomas: c.sintomas, sinaisVitais: { ...c.sinaisVitais } } : null;
  }

  listCaseIds() { return Object.keys(this._casos); }

  // --- p4 ---
  // FetchReferencePriorityMsg(case_id)
  fetchReferencePriority(caseId) {
    const c = this._casos[caseId];
    return c ? c.referencia : null;
  }

  // FetchStudentAttemptsMsg(activity_id): nesta fase devolve dados de exemplo para qualquer instância
  fetchStudentAttempts(/* activityID */) {
    const copia = {};
    for (const [stdID, lista] of Object.entries(this._tentativas)) copia[stdID] = lista.map((t) => ({ ...t }));
    return copia;
  }

  // SaveAnalyticsMsg(metrics_data)
  saveAnalytics(activityID, stdID, metrics) {
    this._analyticsGuardados.set(`${activityID}::${stdID}`, metrics);
  }
}

// ===== ConfigurationManager =====
// Componente ConfigurationManager. Porto externo fornecido: pConfig (IConfiguration).
// Serve config_url (página de configuração) e json_params_url (campos dessa página).
// Porto interno p1 -> Repository (ListCaseIdsMsg). A página NÃO guarda nada no AP: quem recolhe e guarda
// os valores é a Inven!RA, que os devolve mais tarde no pedido "Provide activity" (json_params).

// Campos da página de configuração que a Inven!RA pode recolher (formato de json_params_url).
const PARAMETROS = Object.freeze([
  Object.freeze({ name: 'casos_clinicos', type: 'text/plain' }),
  Object.freeze({ name: 'tempo_limite', type: 'text/plain' }),
  Object.freeze({ name: 'criterio_validacao', type: 'text/plain' }),
]);

class ConfigurationManager {
  constructor(repository) { this._repo = repository; }

  getJsonParams() { return PARAMETROS.map((p) => ({ ...p })); }

  getConfigPage() {
    const casos = this._repo.listCaseIds();
    const checks = casos.map((c) => `<label class="op"><input type="checkbox" class="caso" value="${esc(c)}" checked> ${esc(c)}</label>`).join('');
    return `<!DOCTYPE html>
<html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Triagem de Urgência Hospitalar: configuração</title>
<style>
 body{font-family:system-ui,sans-serif;margin:1rem;color:#1a1a1a}
 h1{font-size:1.1rem;margin:0 0 .3rem}
 p.d,small{color:#555}
 label.campo{display:block;font-weight:600;margin-top:1rem}
 label.op{display:inline-block;margin:.2rem .8rem .2rem 0;font-weight:400}
 input[type=number],select{display:block;margin-top:.3rem;padding:.4rem;min-width:14rem}
</style></head><body>
<h1>Triagem de Urgência Hospitalar: treino de decisão clínica</h1>
<p class="d">Simulação baseada no Protocolo de Manchester. Defina a sessão de treino.</p>

<span class="campo" style="display:block;font-weight:600;margin-top:1rem">Casos clínicos da sessão</span>
<div>${checks}</div>
<small>Os casos selecionados ficam no campo <code>casos_clinicos</code>, separados por ponto e vírgula.</small>
<input type="hidden" id="casos_clinicos" name="casos_clinicos" value="${esc(casos.join(';'))}">

<label class="campo" for="tempo_limite">Tempo limite por caso (segundos)</label>
<input type="number" id="tempo_limite" name="tempo_limite" min="10" max="3600" step="10" value="300">

<label class="campo" for="criterio_validacao">Critério de validação</label>
<select id="criterio_validacao" name="criterio_validacao">
  <option value="prioridade" selected>prioridade (só conta a cor atribuída)</option>
  <option value="prioridade+justificacao">prioridade + justificação clínica obrigatória</option>
</select>

<script>
(function () {
  var campo = document.getElementById('casos_clinicos');
  var checks = document.querySelectorAll('input.caso');
  function atualizar() {
    var v = [];
    for (var i = 0; i < checks.length; i++) { if (checks[i].checked) v.push(checks[i].value); }
    campo.value = v.join(';');
  }
  for (var i = 0; i < checks.length; i++) { checks[i].addEventListener('change', atualizar); }
})();
</script>
</body></html>`;
  }
}

// ===== ExecutionManager =====
// Componente ExecutionManager. Porto externo fornecido: pUser (IExecution).
// Nesta fase implementa apenas o "Deploy" (user_url). O "Provide activity" (POST ao URL da instância,
// apresentação dos casos e submissões do aluno) fica para uma fase posterior.
// Porto interno p2 -> Repository (SaveInstanceMsg).

class ExecutionManager {
  constructor(repository) { this._repo = repository; }

  // user_url: prepara a instância para guardar analytics e devolve o URL que os alunos vão usar.
  deploy(activityID, baseUrl) {
    this._repo.saveInstance(activityID);
    return `${baseUrl}/triurghosp/atividade?id=${encodeURIComponent(activityID)}`;
  }
}

// ===== Evaluator =====
// Subcomponente Evaluator do ValidationAnalyticsEngine. Porto fornecido: pEval (IEvaluation).
// Porto requerido: rRepo (IRepository) -> ligado ao porto p4 do Repository.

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

module.exports = { Repository, ConfigurationManager, ExecutionManager, Evaluator };

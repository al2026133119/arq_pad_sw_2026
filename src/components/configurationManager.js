'use strict';
// Componente ConfigurationManager. Porto externo fornecido: pConfig (IConfiguration).
// Serve config_url (página de configuração) e json_params_url (campos dessa página).
// Porto interno p1 -> Repository (ListCaseIdsMsg). A página NÃO guarda nada no AP: quem recolhe e guarda
// os valores é a Inven!RA, que os devolve mais tarde no pedido "Provide activity" (json_params).
const { escapeHtml: esc } = require('../util');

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

module.exports = { ConfigurationManager, PARAMETROS };

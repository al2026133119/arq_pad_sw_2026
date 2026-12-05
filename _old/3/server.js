const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || 'https://arq-pad-sw-2026.onrender.com';

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const state = {
  config: {
    casos_clinicos: "Caso1; Caso2; Caso3",
    tempo_limite: "300",
    criterio_validacao: "prioridade, justificação"
  },
  referencePriorities: {
    Caso1: "Laranja",
    Caso2: "Amarelo",
    Caso3: "Vermelho"
  },
  sampleCases: {
    Caso1: {
      id: "Caso1",
      titulo: "Dor torácica aguda com irradiação",
      sintomas: "Dor precordial opressiva há 40 minutos com irradiação para o braço esquerdo e sudorese.",
      sinais_vitais: { PA: "155/92 mmHg", FC: "108 bpm", FR: "22 cpm", SpO2: "95%", Temp: "36.8 C" }
    },
    Caso2: {
      id: "Caso2",
      titulo: "Traumatismo do tornozelo sem deformidade grosseira",
      sintomas: "Entorse após queda em escada há 2 horas, dor moderada ao apoio, sem compromisso vascular.",
      sinais_vitais: { PA: "128/78 mmHg", FC: "82 bpm", FR: "16 cpm", SpO2: "99%", Temp: "36.6 C" }
    },
    Caso3: {
      id: "Caso3",
      titulo: "Dispneia súbita grave com hipoxemia",
      sintomas: "Falta de ar súbita em repouso, cianose perioral e incapacidade de falar frases completas.",
      sinais_vitais: { PA: "92/58 mmHg", FC: "134 bpm", FR: "34 cpm", SpO2: "84%", Temp: "37.4 C" }
    }
  }
};

app.get('/', (req, res) => {
  res.json({
    service: "TriUrgHosp Activity Provider",
    status: "online",
    registration: {
      name: "Triagem de Urgência Hospitalar - Treino de decisão clínica",
      config_url: `${BASE_URL}/triurghosp/config.html`,
      json_params_url: `${BASE_URL}/triurghosp/json-params`,
      user_url: `${BASE_URL}/triurghosp/deploy`,
      analytics_url: `${BASE_URL}/triurghosp/analytics`,
      analytics_list_url: `${BASE_URL}/triurghosp/list-analytics`
    }
  });
});

// 1. Configuração (config_url):
app.get('/triurghosp/config.html', (req, res) => {
  res.type('html').send(`<!DOCTYPE html>
<html lang="pt">

<head>
  <meta charset="UTF-8" />
  
  <title>TriUrgHosp - Configuração</title>
  
  <style>
    body { font-family: Arial, sans-serif; max-width: 640px; margin: 2rem auto; padding: 0 1rem; }
    label { display: block; margin-top: 1rem; font-weight: bold; }
    input, textarea { width: 100%; padding: 0.5rem; margin-top: 0.25rem; }
    button { margin-top: 1.25rem; padding: 0.6rem 1.2rem; cursor: pointer; }
  </style>
  
</head>

<body>

  <h1>Triagem de Urgência Hospitalar (TriUrgHosp) - Configuração</h1>
  
  <form id="cfgForm" method="post" action="/triurghosp/config.html">
  
    <label for="casos_clinicos">Casos Clínicos (ex.: Caso1; Caso2; Caso3)</label>
    <input id="casos_clinicos" name="casos_clinicos" type="text" value="${state.config.casos_clinicos}" />

    <label for="tempo_limite">Tempo Limite por Caso (segundos)</label>
    <input id="tempo_limite" name="tempo_limite" type="text" value="${state.config.tempo_limite}" />

    <label for="criterio_validacao">Critério de Validação</label>
    <input id="criterio_validacao" name="criterio_validacao" type="text" value="${state.config.criterio_validacao}" />

    <button type="submit">Guardar</button>
	
  </form>
  
  <p><a href="/triurghosp/json-params">Ver Params (JSON)</a></p>
  
</body>

</html>`);
});

app.post('/triurghosp/config.html', (req, res) => {
  const { casos_clinicos, tempo_limite, criterio_validacao } = req.body;
  if (casos_clinicos) state.config.casos_clinicos = casos_clinicos;
  if (tempo_limite) state.config.tempo_limite = tempo_limite;
  if (criterio_validacao) state.config.criterio_validacao = criterio_validacao;
  res.json({ status: "saved", config: state.config });
});

// 2. Parâmetros de configuração (json_params_url):
app.get('/triurghosp/json-params', (req, res) => {
  res.json([
    {
      name: "casos_clinicos",
      type: "text/plain",
      value: state.config.casos_clinicos
    },
    {
      name: "tempo_limite",
      type: "text/plain",
      value: state.config.tempo_limite
    },
    {
      name: "criterio_validacao",
      type: "text/plain",
      value: state.config.criterio_validacao
    }
  ]);
});

// 3. Deploy (user_url):
app.all('/triurghosp/deploy', (req, res) => {
  const payload = { ...req.query, ...req.body };
  const activityId = payload.activityId || "act-triurg-01";
  const studentId = payload["Inven!RAstdId"] || payload.std_id || "std-2026133119";
  const instanceId = `inst-${Date.now()}`;

  const casesList = state.config.casos_clinicos
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((id) => state.sampleCases[id] || { id, titulo: `Caso ${id}`, sintomas: "Sintomatologia.", sinais_vitais: {} });

  res.json({
    instanceId,
    activityId,
    "Inven!RAstdId": studentId,
    instance_url: `${BASE_URL}/triurghosp/session/${instanceId}?activityId=${encodeURIComponent(activityId)}&stdId=${encodeURIComponent(studentId)}`,
    parameters: {
      casos_clinicos: state.config.casos_clinicos,
      tempo_limite: Number(state.config.tempo_limite) || 300,
      criterio_validacao: state.config.criterio_validacao
    },
    sample_cases: casesList
  });
});

// 4. Analytics disponíveis (analytics_list_url):
app.get('/triurghosp/list-analytics', (req, res) => {
  res.json({
    qualAnalytics: [
      { name: "justificacoes", type: "text/plain" },
      { name: "relatorio", type: "URL" }
    ],
    quantAnalytics: [
      { name: "iniciou", type: "boolean" },
      { name: "concluiu", type: "boolean" },
      { name: "percentagem_concluidos", type: "integer" },
      { name: "percentagem_precisao", type: "integer" },
      { name: "tempo_medio", type: "integer" },
      { name: "numero_subtriagens", type: "integer" },
      { name: "numero_sobretriagens", type: "integer" }
    ]
  });
});

// 5. Pedido de analytics (analytics_url):
app.get('/triurghosp/analytics', (req, res) => {
  const activityId = req.query.activityId || "act-triurg-01";
  const studentId = req.query["Inven!RAstdId"] || req.query.std_id || "std-2026133119";

  res.json({
    activityId,
    "Inven!RAstdId": studentId,
    qualAnalytics: {
      justificacoes: "Caso1: Trombocitopenia severa (Laranja). Caso2: Sintomas gripais com febre algo elevada (Amarelo). Caso3: Paragem cardiorrespiratoria (Vermelho).",
      relatorio: `${BASE_URL}/triurghosp/report?activityId=${encodeURIComponent(activityId)}&stdId=${encodeURIComponent(studentId)}`
    },
    quantAnalytics: {
      iniciou: true,
      concluiu: true,
      percentagem_concluidos: 100,
      percentagem_precisao: 67,
      tempo_medio: 142,
      numero_subtriagens: 1,
      numero_sobretriagens: 0
    }
  });
});

app.listen(PORT, () => {
  console.log(`TriUrgHosp AP running on port ${PORT}`);
});


# AP «Triagem de Urgência Hospitalar» (TriUrgHosp) para a Inven!RA

Servidor RESTful (Node.js ≥ 18, **sem dependências**) que responde, com dados de exemplo, aos cinco pedidos da
Inven!RA com URL fixos. O serviço «Provide activity» **não** está implementado (responde 501), como pedido.

## Serviços (prefixo `/triurghosp`)

| Pedido da Inven!RA | Método e URL | Resposta |
|---|---|---|
| Página de configuração (`config_url`) | `GET /triurghosp/config.html` | HTML com os campos `casos_clinicos`, `tempo_limite`, `criterio_validacao` (sem botão «Guardar») |
| Parâmetros (`json_params_url`) | `GET /triurghosp/json-params` | `[{"name":"casos_clinicos","type":"text/plain"}, …]` |
| Deploy (`user_url`) | `GET /triurghosp/deploy?activityID=<id>` | texto: URL de acesso à atividade |
| Analytics disponíveis (`analytics_list_url`) | `GET /triurghosp/list-analytics` | `{"qualAnalytics":[…],"quantAnalytics":[…]}` |
| Analytics (`analytics_url`) | `POST /triurghosp/analytics` com `{"activityID":"…"}` | JSON com os analytics de todos os alunos (exemplo: 1001, 1002, 1003) |

Extras: `GET /triurghosp/registo.json` (ficheiro de registo com os cinco URL), `GET /health`,
`GET /triurghosp/relatorio?…` (URL do analytics qualitativo «relatorio», assinado) e `/triurghosp/atividade` (501).

```bash
npm start                      # http://localhost:3000
npm test                       # 17 testes (node:test)
curl localhost:3000/triurghosp/json-params
curl "localhost:3000/triurghosp/deploy?activityID=IAP1-A3"
curl -X POST -H 'Content-Type: application/json' -d '{"activityID":"IAP1-A3"}' localhost:3000/triurghosp/analytics
```

## Deploy no Render (https://arq-pad-sw-2026.onrender.com)

1. Colocar esta pasta num repositório Git (GitHub/GitLab).
2. Render → *New* → *Blueprint* (usa `render.yaml`) **ou** *New Web Service* com: nome `arq-pad-sw-2026`,
   runtime Node, *Build Command* `echo ok`, *Start Command* `node src/server.js`, *Health Check Path* `/health`.
3. Variáveis de ambiente: `PUBLIC_URL=https://arq-pad-sw-2026.onrender.com` e `REPORT_SECRET` (qualquer valor
   aleatório; o `render.yaml` gera-o). Sem `PUBLIC_URL`, os URL devolvidos derivam do cabeçalho `Host`.
4. Registar na Inven!RA o conteúdo de `https://arq-pad-sw-2026.onrender.com/triurghosp/registo.json`.

No plano gratuito o serviço adormece após inatividade: o primeiro pedido demora.

## Arquitetura interna (documento APS_ArqIntAP) → código

| Componente / subcomponente | Ficheiro | Porto externo / interno |
|---|---|---|
| ConfigurationManager | `src/components/configurationManager.js` | `pConfig` (IConfiguration); `p1` → Repository |
| ExecutionManager | `src/components/executionManager.js` | `pUser` (IExecution); `p2` → Repository (só *deploy*) |
| ValidationAnalyticsEngine (AnalyticsFacade) | `src/components/validationAnalyticsEngine.js` | `pValidationAnalytics` (IValidationAnalytics); `p4` → Repository |
| ↳ Evaluator | `src/components/evaluator.js` | `p5`; `p3` (fase posterior) |
| ↳ AnalyticsDirector, InvenRAAnalyticsBuilder, HtmlReportBuilder | `src/analytics/` | `p6`–`p10` |
| Repository (em memória, dados de exemplo) | `src/components/repository.js` | `p1`, `p2`, `p4` |

A camada HTTP (`src/http/app.js`) só traduz pedidos REST para chamadas aos portos externos.

## Padrão de criação: **Builder**

**Caso.** Cada aluno tem um registo de analytics com 7 valores quantitativos e 2 qualitativos que têm de coincidir
exatamente (nomes, ordem, tipos) com o catálogo devolvido em `list-analytics`, e o mesmo conteúdo tem duas
representações: o JSON da Inven!RA (`analytics_url`) e a página HTML do relatório do professor. Construir isto
num único método misturaria cálculo, formato e validação.

| Papel no padrão | Classe |
|---|---|
| Builder (interfaces IAnalyticsBuilder e IAnalyticsResult) | `AnalyticsBuilder` |
| ConcreteBuilder 1: JSON da Inven!RA | `InvenRAAnalyticsBuilder` (recusa entregar um produto incompleto) |
| ConcreteBuilder 2: HTML do relatório | `HtmlReportBuilder` |
| Director: sequência de 8 passos | `AnalyticsDirector.construct(builder, studentResult)` |
| Cliente | `ValidationAnalyticsEngine` (escolhe o builder, chama o Director, pede `getResult()`) |

`analyticsCatalog.js` é a fonte única do catálogo: `list-analytics` e o Builder usam-no, por isso não divergem.
Acrescentar uma nova representação (por exemplo CSV) é um novo ConcreteBuilder, sem mexer no Director.

Alternativas consideradas: *Singleton* para o Repository (preferiu-se injeção de dependências na raiz de
composição, `src/server.js`, que é mais testável) e *Factory Method* para o critério de validação (pouco relevante
enquanto o AP só responde com dados de exemplo).

Diagramas: `docs/componentes_padrao_builder.svg|png` (fonte: `docs/gerar_componentes.py`) e
`docs/sequencia_padrao_builder.svg|png` (fonte: `docs/sequencia_padrao_builder.mmd`).

## Decisões e diferenças face aos documentos

- **Nomes sem espaços.** O JSON do documento APS_AP tem espaços finais (`"tempo_limite "`, `"relatorio "`, `"iniciou "`,
  `"percentagem_precisao "`) e uma vírgula a mais na lista de parâmetros; aqui estão corrigidos (JSON válido).
- **Deploy por GET.** A especificação (Pedidos da Inven!RA, ponto 3) diz que o `user_url` recebe um GET com o
  identificador da instância. O nome do parâmetro não é indicado: aceita-se `activityID`, `activityId`, `instanceID`,
  `id`, ou qualquer parâmetro único; também se aceita POST com JSON.
- **Formato dos analytics.** Segue «Activity Providers na Inven!RA» (`inveniraStdID` em texto; itens
  `{name,type,value}` também nos qualitativos), e não o exemplo ligeiramente diferente da página dos pedidos.
- **p1 / SaveConfigurationMsg.** A página de configuração não guarda nada no AP (a Inven!RA guarda e devolve os
  valores no «Provide activity»), pelo que `SaveConfigurationMsg` não é usada nesta fase; `p1` serve para listar os casos.
  Foram acrescentadas as mensagens `ListCaseIdsMsg`, `SaveInstanceMsg` e `FetchStudentAttemptsMsg`.
- **Relatório assinado.** O URL `relatorio` leva uma assinatura HMAC, para que as prioridades de referência
  (mostradas ao professor) não sejam acessíveis ao aluno; só circula na resposta de `analytics_url`.
- **Dados de exemplo** em `src/data/sampleData.js`: os analytics são os mesmos para qualquer `activityID`.

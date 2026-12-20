# TriUrgHosp — Activity Provider (RESTful)

Implementação RESTful do Activity Provider Triagem de Urgência Hospitalar (TriUrgHosp) para integração com a plataforma Inven!RA.

## Endpoints:

1. Configuração (config_url): GET /triurghosp/config.html
2. Parâmetros (json_params_url): GET /triurghosp/json-params
3. Deploy (user_url): GET/POST /triurghosp/deploy?activityID=…
4. Analytics disponíveis (analytics_list_url): GET /triurghosp/list-analytics
5. Pedido de analytics (analytics_url): POST /triurghosp/analytics
6. Relatório qualitativo: GET /triurghosp/relatorio?activityID=…&stdID=…


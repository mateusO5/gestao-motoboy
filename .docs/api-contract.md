# Contrato da API

A base local é configurada em `VITE_API_BASE_URL`; o exemplo de desenvolvimento é `http://localhost:3000/api/v1`. Em produção, use HTTPS.

## Regras gerais

- Transporte HTTP com payloads JSON e prefixo `/api/v1`.
- Identificadores são strings opacas; valores monetários são inteiros em centavos.
- Operações protegidas usam um cookie de sessão opaco, `HttpOnly`, persistente por até 12 horas e validado pelo banco.
- O cookie é enviado com `SameSite=Lax` em desenvolvimento e `SameSite=None; Secure` em produção. Mutations autenticadas exigem o cabeçalho `X-Requested-With`.
- CORS aceita somente origens explicitamente configuradas e credenciais; não usar `*`.
- O cliente não envia credenciais de banco e nunca se conecta diretamente ao MySQL.

## Endpoints

| Método e caminho | Autenticação | Comportamento |
|---|---|---|
| `GET /health` | Não | Verifica conectividade com o banco; responde `200` ou `503`. |
| `POST /auth/login` | Não | Recebe `{ "login": "...", "password": "..." }`; retorna o administrador e define o cookie HttpOnly. |
| `POST /auth/logout` | Sim | Revoga a sessão atual, limpa o cookie e retorna `204`. |
| `GET /auth/session` | Sim | Retorna administrador e expiração da sessão. |
| `GET /routes` | Sim | Retorna rotas ativas, valores em centavos e ordem de prioridade. |
| `GET /deliverers` | Sim | Retorna entregadores; `?includeInactive=true` inclui inativos. |
| `POST /deliverers` | Sim | Cria entregador ativo; aceita valor-base opcional da diária. |
| `PATCH /deliverers/{id}` | Sim | Atualiza nome, estado ativo ou diária-base padrão. |
| `GET /deliverers/{id}/draft` | Sim | Retorna `{ "routeIds": ["..."] }` do rascunho. |
| `PUT /deliverers/{id}/draft` | Sim | Substitui os identificadores do rascunho. |
| `GET /deliverers/{id}/allowance?shift=afternoon` | Sim | Retorna a diária-base de hoje para o turno `afternoon` ou `night`. |
| `PUT /deliverers/{id}/allowance` | Sim | Recebe `{ "valueCents": 3500, "shift": "night" }` e atualiza o valor-base do turno para hoje. |
| `POST /deliverers/{id}/trips` | Sim | Recebe `{ "routeIds": ["..."], "shift": "night", "earlyEntry": true }`; `date` pode ser enviada para cadastrar em outro dia. Cria saída, itens e diária atomicamente e limpa o rascunho. |
| `GET /reports?period=day&date=YYYY-MM-DD` | Sim | Retorna o resumo financeiro; também aceita `period=week` ou `month` e filtro opcional `delivererId`. |
| `GET /reports/day-details?date=YYYY-MM-DD` | Sim | Lista as saídas, itens de rota e diárias do dia. `delivererId` é opcional. |
| `PATCH /reports/trips/{id}` | Sim | Corrige entregador, data, turno e valores das rotas em uma transação. Itens omitidos são removidos; lista vazia remove a saída. |
| `DELETE /reports/trips/{id}` | Sim | Exclui a saída e seus itens; remove a diária do turno se não restarem saídas nesse turno/data. |
| `PATCH /reports/allowances/{id}` | Sim | Corrige entregador, data, turno, valor-base e entrada antecipada. |
| `DELETE /reports/allowances/{id}` | Sim | Exclui a diária selecionada. |
| `GET /reports/deliverer-detail?period&date&delivererId` | Sim | Retorna saídas, rotas e totais do entregador no período (PDF). |
| `POST /reports/reset` | Sim | Corpo `{ "date": "YYYY-MM-DD" }`; apaga saídas, diárias e rascunhos associados. |

O relatório responde com `period`, `totals`, `deliverers` e `byDate`. Os totais contêm `orders`, `trips`, `variableValueCents`, `allowanceCents`, `earlyEntryBonusCents` e `totalValueCents`. Cada entregador e dia inclui o detalhamento em `shifts.afternoon`, `shifts.night` e `shifts.unassigned`. Relatórios semanais e mensais retornam um item `byDate` para cada dia, inclusive dias sem registros.

## Turnos e diárias

- Tarde: 11h–16h. Noite: início padrão às 17h, com possibilidade de início às 16h.
- Encerramento noturno: 22h15 de segunda a quinta e 22h30 de sexta a domingo.
- Cada turno com saída tem uma diária. A opção `earlyEntry` é aceita somente no turno da noite e adiciona R$ 10,00 uma vez por diária/turno.
- O servidor valida e calcula os valores; o cliente envia valores em centavos e não é fonte de verdade financeira.
- Registros anteriores sem turno são classificados pelo horário local (`America/Bahia`) de `registered_at`/`created_at` quando dentro do intervalo de um turno; os demais aparecem como `unassigned`. A migração preserva valores e não concede adicional retroativo.
- Uma mesma rota pode repetir em `routeIds`; cada ocorrência é um pedido.

## Erros e segurança

Respostas não exitosas usam `{ "error": { "code": "...", "message": "...", "requestId": "..." } }`. Usar status HTTP apropriados: `400` para formato inválido, `401` para ausência/expiração de autenticação, `404` para recurso inexistente, `409` para conflito, `422` para regra de negócio e `500` para falha inesperada. Respostas `500` não expõem stack traces, credenciais ou detalhes internos do banco.

CORS permite somente origens explicitamente configuradas. O cookie é revogado no logout e expira após 12 horas; o frontend restaura a sessão consultando `GET /auth/session`, sem guardar senha ou token em armazenamento acessível ao JavaScript. O renderer Electron mantém `nodeIntegration` desligado e `contextIsolation` habilitado. O primeiro administrador é provisionado por comando executado no servidor, sem senha padrão ou segredo versionado.

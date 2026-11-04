# Contrato inicial da API

Este contrato é a referência inicial para implementar a API do Gestão Motoboy. A base local é configurada em `VITE_API_BASE_URL`; o exemplo de desenvolvimento é `http://localhost:3000/api/v1`. Em produção, a API deve ser servida por HTTPS.

## Regras gerais

- Transporte HTTP com payloads JSON e prefixo `/api/v1`.
- Identificadores são strings opacas; valores monetários são inteiros em centavos.
- Operações protegidas usam `Authorization: Bearer <token>`.
- O login emite um token de sessão opaco, aleatório e expirável. O cliente o mantém somente em memória; reiniciar o aplicativo exige novo login. Logout revoga a sessão no servidor.
- O servidor armazena somente o hash do token, aplica expiração de sessão após 12 horas e valida a sessão em cada requisição protegida.
- CORS aceita somente a origem de desenvolvimento configurada e a origem segura registrada pelo aplicativo desktop. Não usar `*`.
- O cliente não envia credenciais de banco e nunca se conecta diretamente ao MySQL.

## Endpoints

| Método e caminho | Autenticação | Comportamento |
|---|---|---|
| `GET /health` | Não | Verifica conectividade com o banco; responde `200` quando disponível ou `503` quando indisponível. |
| `POST /auth/login` | Não | Recebe `{ "login": "...", "password": "..." }`; retorna `200` com `{ "admin": { "id": "...", "login": "..." }, "token": "...", "expiresAt": "..." }`. |
| `POST /auth/logout` | Sim | Revoga a sessão atual; retorna `204`. |
| `GET /auth/session` | Sim | Retorna `{ "admin": { "id": "...", "login": "..." }, "expiresAt": "..." }`. |
| `GET /routes` | Sim | Retorna `{ "routes": [{ "id": "...", "name": "...", "valueCents": 800, "priorityOrder": 1 }] }`. |
| `GET /deliverers` | Sim | Retorna `{ "deliverers": [{ "id": "...", "name": "...", "active": true }] }`; entregadores inativos podem ser incluídos via `?includeInactive=true`. |
| `POST /deliverers` | Sim | Recebe `{ "name": "..." }`; cria entregador ativo e retorna `201` com `{ "deliverer": { ... } }`. |
| `PATCH /deliverers/{id}` | Sim | Atualiza `name` e/ou `active`; retorna `{ "deliverer": { ... } }`. Desativar não remove histórico. |
| `GET /deliverers/{id}/draft` | Sim | Retorna `{ "routeIds": ["..."] }` para o rascunho do entregador. |
| `PUT /deliverers/{id}/draft` | Sim | Recebe `{ "routeIds": ["..."] }` e substitui o rascunho; retorna o estado salvo. |
| `POST /deliverers/{id}/trips` | Sim | Recebe `{ "routeIds": ["..."] }`; registra saída, itens e diária atomicamente e limpa o rascunho do entregador; retorna `201` com `{ "trip": { "id": "...", "delivererId": "...", "registeredAt": "...", "routes": [{ "id": "...", "name": "...", "valueCents": 800 }], "valueCents": 800, "allowanceApplied": true } }`. |
| `GET /reports?period=day&date=YYYY-MM-DD` | Sim | Retorna o resumo diário. `period` também aceita `week` e `month`; `date` identifica a data, semana ou mês de referência. `delivererId` é um filtro opcional. |
| `POST /reports/reset` | Sim | Corpo `{ "date": "YYYY-MM-DD" }`. Apaga definitivamente as saídas e diárias do dia e todos os rascunhos de rotas. Retorna `{ date, deletedTrips }`. |

O relatório responde com `{ "period": { "type": "...", "startDate": "...", "endDate": "..." }, "totals": { "orders": 0, "trips": 0, "variableValueCents": 0, "allowanceCents": 0, "totalValueCents": 0 }, "deliverers": [{ "delivererId": "...", "name": "...", "orders": 0, "trips": 0, "variableValueCents": 0, "allowanceCents": 0, "totalValueCents": 0 }] }`.

## Erros

Respostas não exitosas usam o formato:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Os dados enviados são inválidos.",
    "requestId": "..."
  }
}
```

Usar status HTTP apropriados: `400` para formato inválido, `401` para ausência ou expiração de autenticação, `403` para operação não permitida, `404` para recurso inexistente, `409` para conflito, `422` para regra de negócio e `500` para falha inesperada. Respostas `500` não expõem stack traces, credenciais ou detalhes internos do banco. Erros de rede devem ser apresentados pelo cliente sem indicar que a operação foi salva.

## Configuração e segurança

- Desenvolvimento: definir `VITE_API_BASE_URL` em `.env.local`; `.env.example` contém somente um exemplo sem segredo.
- Produção: o pipeline de empacotamento define a URL HTTPS da API; o valor não é segredo.
- CORS deve permitir somente origens explicitamente configuradas. O renderer Electron não tem `nodeIntegration`; `contextIsolation` permanece habilitado e a API aceita exclusivamente operações autenticadas e validadas.
- O primeiro administrador será provisionado por comando administrativo executado no servidor, com senha solicitada interativamente e sem senha padrão ou segredo versionado.

## Ajustes: quantidade por rota, diária e relatório por entregador

- Entregadores passam a retornar dailyAllowanceCents; POST/PATCH /deliverers aceitam esse campo (padrão 3500, Diego 5500).
- Uma mesma rota pode repetir em outeIds (rascunho e saída): cada repetição é um pedido.
- GET /deliverers/:id/allowance e PUT /deliverers/:id/allowance ({ valueCents }): diária de hoje, editável manualmente.
- GET /reports/deliverer-detail?period&date&delivererId: saídas com rotas e totais do entregador no período (usado no PDF).
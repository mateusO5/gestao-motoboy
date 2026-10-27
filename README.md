# Gestão Motoboy

Sistema administrativo para registrar saídas de entregadores, acompanhar valores e consultar relatórios.
A interface escura em tons de roxo consome a API Node.js/MySQL do projeto; o empacotamento desktop (Electron) pertence à Fase 4.

## Funcionalidades

- Login de administrador (sessão mantida apenas em memória).
- Cadastro, edição, desativação e reativação de entregadores; o histórico é preservado.
- Seleção do entregador e dos bairros da saída, com rascunho salvo por entregador no servidor.
- Lista inicial com bairros prioritários e consulta da lista completa em ordem alfabética.
- Registro da saída com pedidos, valor e diária de R$ 35,00 aplicada uma vez por entregador/dia.
- Resumo do dia e relatórios diário, semanal (segunda a domingo) e mensal, com filtro por entregador.
- Histórico dos últimos 7 dias, do mais recente para o mais antigo.

## Como usar

1. Inicie a API (veja [Executar a API localmente](#executar-a-api-localmente)) e, em outro terminal, `npm run dev`.
2. Entre com o login criado por `npm run admin:create`.
3. Na aba **Rotas**, escolha o entregador e clique nos bairros da saída.
4. Confira pedidos e valor no painel e clique em **Registrar saída**.
5. Consulte **Resumo**, **Relatórios** e **Entregadores** pelo menu lateral.

## Tecnologias

- React 19
- TypeScript
- Vite
- Tailwind CSS 4
- Oxlint
- Vitest para testes unitários
- API Fastify com MySQL (workspace `server`)

## Requisitos

- Node.js 22.12.0 ou superior
- npm

## Instalação

No diretório do projeto, instale as dependências:

```bash
npm install
```

## Comandos disponíveis

Inicia o servidor de desenvolvimento:

```bash
npm run dev
```

Executa o lint:

```bash
npm run lint
```

Gera a build de produção:

```bash
npm run build
```

Visualiza a build de produção localmente:

```bash
npm run preview
```

Executa os testes unitários:

```bash
npm test
```

## Estrutura principal

```text
src/
├── App.tsx                    # Alterna entre login e área administrativa
├── components/                # Componentes compartilhados (métricas, mensagens, relatório)
├── domain/                    # Regras de rotas, datas e valores, com testes
├── features/                  # auth, shell, routes, deliverers, summary e reports
├── services/api/              # Cliente HTTP e funções dos endpoints
├── types/                     # Tipos da API
├── index.css                  # Estilos globais
└── main.tsx                   # Inicialização do React
shared/
└── routes.ts                  # Rotas, tarifas e diária usadas pelo seed da API
server/
├── db/                         # Migrações e seeds MySQL
└── src/                        # API Fastify, autenticação e relatórios
```

## Preparação da versão desktop

As Fases 1 a 3 do PRD complementar estão implementadas; a Fase 4 (Electron e instaladores) ainda não foi iniciada.

- Decisões e plano de implementação: [`.docs/prd-complementar.md`](.docs/prd-complementar.md).
- Contrato da API: [`.docs/api-contract.md`](.docs/api-contract.md).
- Crie `.env.local` com `VITE_API_BASE_URL=http://localhost:3000/api/v1` (veja `.env.example`). O valor não é segredo, mas o arquivo é ignorado pelo Git.

### Executar a API localmente

Requisitos adicionais: MySQL 8+, Node.js 22.12.0 ou superior, e um schema MySQL criado previamente para a aplicação.

1. Copie `server/.env.example` para `server/.env` e preencha as credenciais de uma conta MySQL com acesso somente ao schema da aplicação. Não use credenciais de produção em ambiente local.
2. Na raiz do projeto, instale os workspaces com `npm install`.
3. Crie o esquema e os dados iniciais, depois provisione o primeiro administrador:

```bash
npm run db:migrate
npm run db:seed
npm run admin:create
```

O comando de provisionamento solicita login e senha interativamente e não fornece senha padrão. Em seguida, inicie o servidor da API:

```bash
npm run dev:api
```

A API escuta por padrão em `http://127.0.0.1:3000`, e o endpoint de verificação é `GET /health`. Configure `ALLOWED_ORIGINS` no `server/.env` para as origens estritamente necessárias. Em produção, use HTTPS e habilite TLS para a conexão MySQL.

Os testes de integração MySQL são opcionais e exigem um banco isolado cujo nome termina em `_test`. Configure `MYSQL_TEST_HOST`, `MYSQL_TEST_USER` e `MYSQL_TEST_DATABASE` (mais porta/senha/TLS se necessário) para executá-los. Sem essas variáveis, a suíte unitária e os testes HTTP continuam executando, e apenas a verificação de integração real do MySQL fica ignorada.

## Persistência local

Os dados são armazenados no navegador para manter o MVP simples e independente de backend.
O aplicativo persiste:

- rotas selecionadas durante a montagem de uma saída;
- saídas concluídas;
- registros diários finalizados.

Para começar com dados limpos durante o desenvolvimento, limpe o armazenamento local do site nas ferramentas do navegador.

## Validação

Antes de considerar uma alteração pronta, execute:

```bash
npm run lint
npm run build
```

A interface web consome a API autenticada; os dados são mantidos no MySQL e nada é gravado no `localStorage`.

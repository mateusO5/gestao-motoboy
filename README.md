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

As Fases 1 a 4 do PRD complementar estão implementadas (itens manuais pendentes estão indicados no PRD).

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

## Aplicativo desktop (Electron)

O aplicativo desktop é uma janela Electron (`electron/main.cjs` e `electron/preload.cjs`) com `contextIsolation` ativo, `nodeIntegration` desligado e `sandbox` ligado. O front-end empacotado é servido pelo esquema `app://gestao`, que precisa estar em `ALLOWED_ORIGINS` na API.

A URL da API é definida em **tempo de build** por `VITE_API_BASE_URL` (não é segredo). Para produção, use HTTPS, por exemplo `VITE_API_BASE_URL=https://api.exemplo.com/api/v1 npm run desktop:dist:win`.

```bash
npm run desktop:dev        # com `npm run dev` ativo; abre o Electron apontando para o Vite
npm run desktop:start      # gera o build e abre o Electron localmente
npm run desktop:dist:win   # instalador NSIS em release/ (executar no Windows)
npm run desktop:dist:mac   # DMG em release/ (executar no macOS)
```

- Nome, versão e id do aplicativo ficam no `package.json` (`version`, `build`). Ícone: `build/icon.png` (provisório, 512x512; substitua pelo definitivo).
- Dados de negócio ficam apenas no MySQL do servidor. O aplicativo não grava dados locais além do cache do Electron; a sessão vive em memória. Desinstalar não afeta o banco (`deleteAppDataOnUninstall: false`).
- **Atualização manual:** aumente `version` no `package.json`, gere o instalador e execute-o por cima da versão instalada.
- **Assinatura:** os instaladores gerados não são assinados. No Windows, o SmartScreen exibirá aviso até que haja certificado de assinatura de código (configure `CSC_LINK`/`CSC_KEY_PASSWORD` no ambiente de build, nunca no repositório). No macOS, é necessário Apple Developer ID e notarização; sem isso o Gatekeeper bloqueia o app (o usuário precisa liberar em Ajustes do Sistema > Privacidade e Segurança). O DMG só pode ser gerado em um Mac.
- Com a API indisponível, a interface exibe a mensagem de erro de conexão e mantém o usuário na tela atual.

## Implantação e operação

- **Variáveis de ambiente da API:** veja `server/.env.example`. `ALLOWED_ORIGINS` deve listar apenas as origens necessárias (`app://gestao` para o desktop). Em produção, use HTTPS e `DATABASE_SSL=true`.
- **Migrações:** `npm run db:migrate` (idempotente, com lock). Dados iniciais: `npm run db:seed`.
- **Administrador:** `npm run admin:create` pede login e senha de forma interativa. Para recuperar o acesso, execute o mesmo comando no servidor com acesso ao banco.
- **Backup/restauração do MySQL:** `mysqldump --single-transaction -u USUARIO -p gestao_motoboy > backup.sql` e `mysql -u USUARIO -p gestao_motoboy < backup.sql`. Defina frequência, retenção e responsável, e teste a restauração periodicamente.
- Não versione `.env`, `.env.local`, `server/.env`, dumps de banco nem a pasta `release/`.

## Validação

Antes de considerar uma alteração pronta, execute:

```bash
npm run lint
npm run build
npm run build:api
npm test
```

A interface consome a API autenticada; os dados são mantidos no MySQL e nada é gravado no `localStorage`.

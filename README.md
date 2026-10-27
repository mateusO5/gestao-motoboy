# App Entregador

Aplicação mobile-first para entregadores controlarem rotas, saídas e ganhos do dia.
O projeto possui uma interface escura em tons de roxo, navegação simples e persistência local, sem necessidade de backend.

## Funcionalidades

- Visualização dos ganhos atuais e da diária fixa de R$ 35,00.
- Seleção de bairros para montar uma saída.
- Lista inicial com bairros prioritários.
- Consulta da lista completa de bairros em ordem alfabética.
- Cálculo do valor e da quantidade de pedidos de cada saída.
- Registro da saída pelo botão **Entregar pedido**.
- Finalização explícita do turno pelo botão **Turno finalizado**.
- Resumo do dia com quantidade de pedidos, saídas, total acumulado e bairros realizados em cada saída.
- Histórico dos dias registrados.
- Persistência das rotas, saídas e históricos no `localStorage`.
- Menu lateral com as seções de rotas, resumo e histórico.

## Como usar

1. Abra a tela **Rotas por bairro**.
2. Clique nos bairros que farão parte da saída.
3. Confira a quantidade de pedidos e o valor da saída.
4. Clique em **Entregar pedido** para registrar a saída.
5. Repita o processo para as próximas saídas.
6. Clique em **Turno finalizado** para salvar o total do dia no histórico e iniciar um novo turno.
7. Use o menu lateral para consultar o resumo do dia ou o histórico.

## Tecnologias

- React 19
- TypeScript
- Vite
- Tailwind CSS 4
- Oxlint
- Vitest para testes unitários de domínio
- `localStorage` para persistência no navegador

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
├── App.tsx                    # Composição da aplicação e navegação atual
├── components/                # Componentes compartilhados
├── data/                      # Dados iniciais de bairros e tarifas
├── domain/                    # Regras de domínio e testes
├── features/                  # Seções de rotas, resumo e histórico
├── services/api/              # Cliente HTTP da futura API
├── types/                     # Tipos compartilhados
├── index.css                  # Estilos globais
└── main.tsx                   # Inicialização do React
```

## Preparação da versão desktop

A Fase 1 do PRD complementar foi concluída: decisões arquiteturais, contrato inicial da API, organização do front-end e testes unitários de domínio estão documentados e estruturados. A implementação atual ainda é a aplicação web; Electron, backend Fastify e persistência MySQL serão entregues nas fases seguintes.

- Decisões e plano de implementação: [`.docs/prd-complementar.md`](.docs/prd-complementar.md).
- Contrato inicial da API: [`.docs/api-contract.md`](.docs/api-contract.md).
- Configure `VITE_API_BASE_URL` em `.env.local` para chamadas futuras. O arquivo `.env.example` contém um exemplo sem credenciais.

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

O projeto não possui backend nem autenticação. Os dados permanecem apenas no navegador utilizado.

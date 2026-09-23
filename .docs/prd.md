# PRD: App Entregador

## 1. Visão geral

Este projeto consiste em uma aplicação mobile-first para entregadores, inspirada visualmente em uma página de delivery/gestão de rotas. A interface prioriza uso em smartphones, com visual escuro em tons roxo e foco em organização de entregas, ganhos e histórico.

O app deve permitir ao entregador:

- visualizar o resumo do dia e do ganho atual;
- abrir um menu lateral com opções de rotas e relatórios;
- selecionar bairros e rotas para uma saída;
- priorizar um conjunto de bairros mais frequentes;
- consultar todas as rotas quando necessário;
- calcular e registrar a rota de cada saída de forma simples.

## 2. Objetivo do produto

Criar uma interface prática para que o entregador consiga:

- acompanhar rapidamente os ganhos atuais;
- organizar as rotas do dia;
- escolher bairros para cada saída;
- ter visibilidade do histórico dos dados diários e semanais;
- manter o fluxo simples, claro e mobile-first.

## 3. Escopo do MVP

### Incluído

- layout principal em mobile-first;
- fundo roxo escuro;
- topo com menu à esquerda, logo à direita e barra de ganhos centalizada;
- menu lateral com opções:
  - Rotas por bairro
  - Resumo do dia
  - Histórico
- painel principal com valor do ganho atual;
- destaque de diária fixa de R$ 35,00 somada ao valor atual do dia;
- botão “Entregar pedido”;
- seleção de bairros de prioridade no painel principal;
- lista curta de 7 bairros prioritários;
- botão secundário “Ver todas as rotas” para exibir a lista completa;
- agrupamento e ordenação por bairro/rota;
- cálculo de rotas por saída;
- armazenamento local do estado relevante do app (no MVP, priorizar estado local em memória e/ou localStorage, conforme for mais simples e confiável).

### Fora do escopo

- autenticação de usuário;
- backend real;
- sincronização em nuvem;
- integração com pagamentos;
- login de entregadores múltiplos;
- cadastros e manutenção de dados de clientes;
- edição de rotas em banco externo;
- notificações push;
- mapa ou geolocalização.

## 4. Requisitos de negócio

### RF01. Layout principal

A tela inicial deve ter um visual dark premium em roxo escuro e seguir o estilo da referência enviada.

### RF02. Topo

No topo da tela, devem existir:

- ícone de menu no canto superior esquerdo;
- logotipo no canto superior direito;
- barra central de ganhos atuais.

### RF03. Menu lateral

Ao clicar no ícone de menu, o app deve abrir um painel lateral com as opções:

- Rotas por bairro
- Resumo do dia
- Histórico

### RF04. Rotas por bairro

O menu de rotas deve listar todos os bairros com seus valores de rota:

- Pituba 8
- Itaigara 8
- Nordeste 8
- Amaralina 8
- Caminho das Árvores 9
- Costa Azul 9
- Candial 9
- Cidade Jardim 9
- Horto Florestal 9
- Rio Vermelho 9
- Brotas 10
- Armação 10
- Stiep 10
- Cabula 13
- Horto Bela Vista 13
- Santa Teresa 13
- Imbui 13
- Eng. Brotas 13
- Pernambues 12
- Federação 12
- Eng. Federação 12
- Boca do Rio 15
- Pituaçu 15
- Parque Bela Vista 9
- Ondina 15
- Luiz Anselmo 15
- Graça 15
- Garcia 15
- Canela 15
- Apipema 15
- Matatu 15
- Campo Grande 16
- Dois de Julho 16
- Barra 16
- Barris 16

### RF05. Tela principal de entrega

Na tela principal, o usuário deve ver um botão “Entregar pedido”.

Ao clicar, ele deve poder selecionar as rotas do dia, sendo mostradas inicialmente apenas 7 bairros prioritários:

- Pituba
- Itaigara
- Caminho das Árvores
- Costa Azul
- Armação
- Amaralina
- Candeal

### RF06. Rotas extras

Se a rota desejada não estiver entre os 7 primeiros, o app deve oferecer um botão menor chamado “Ver todas as rotas”, que mostra a lista completa em ordem alfabética.

### RF07. Cálculo de rota e saída

O sistema deve permitir que o entregador selecione bairros para uma saída e calcular:

- quantidade de pedidos;
- quantidade de saídas;
- valor total da saída;
- valor total do dia.

A lógica deve considerar que cada bairro tem um valor fixo e que a soma das rotas define o ganho para a saída e o total geral.

### RF08. Ganho atual

O bloco de ganhos atuais deve mostrar:

- ganho atual do dia;
- valor da diária fixa de R$ 35,00;
- soma total da diária + ganho atual.

### RF09. Resumo do dia

Dentro do menu ou em um painel de resumo, deve haver informações:

- quantidade de pedidos;
- quantidade de saídas;
- valor total do dia.

### RF10. Histórico

O histórico deve mostrar:

- resumo do dia;
- resumo de ontem;
- resumo da semana.

### RF11. Persistência

O projeto deve salvar o cálculo das saídas e sua relação com os bairros/rotas em algum mecanismo local persistente, de preferência sem exigir backend. A solução mais simples e válida para MVP é `localStorage`.

## 5. Requisitos visuais

- fundo principal roxo escuro;
- visual mobile-first;
- logo no topo direito;
- ícone de menu no topo esquerdo;
- painel central com valor de ganho atual em destaque;
- elementos com espaçamento e contraste amplos para boa leitura em celular;
- botões com estilo simples e legível;
- foco em simplicidade e clareza, evitando poluição visual.

## 6. Requisitos de dados

Os dados principais do app devem seguir este modelo mínimo:

```ts
export type RouteValue = {
  name: string
  value: number
}

export type DailySummary = {
  totalOrders: number
  totalTrips: number
  totalValue: number
}

export type RouteSelection = {
  id: string
  name: string
  value: number
  selected: boolean
}
```

Os tipos devem ser armazenados em `src/types` usando `type`, conforme o padrão já definido no projeto.

## 7. Estrutura sugerida do projeto

- `src/types`: tipos compartilhados do app.
- `src/components`: componentes visuais e modulares.
- `src/data`: dados de bairros e rotas.
- `src/utils`: funções para cálculo de métricas e resumo.
- `src/App.tsx`: composição principal da interface.
- `src/index.css`: estilos base e ajustes globais com Tailwind.

## 8. Critérios de aceite

1. A tela inicial possui fundo roxo escuro, com topbar e área central de ganhos.
2. O ícone de menu abre um menu lateral com as opções de rotas, resumo e histórico.
3. O menu de rotas mostra todos os bairros e valores informados.
4. A tela principal mostra 7 bairros prioritários por padrão.
5. Existe um botão “Ver todas as rotas” quando o usuário precisa acessar a lista completa.
6. O app calcula valor total, quantidade de pedidos e número de saídas.
7. A diária fixa de R$ 35,00 entra no cálculo do ganho atual.
8. O histórico apresenta resumo do dia, ontem e semana.
9. A interface funciona bem em telas mobile.
10. Os dados de rotas, ganhos e histórico podem ser mantidos no cliente sem necessidade de backend no MVP.

## 9. Plano de implementação

### Fase 1: Base e estrutura

1. **Configurar estrutura inicial do app**
   - confirmar a base Vite + React + TypeScript + Tailwind.
   - confirmar as pastas do projeto e a organização.
   - [x] Criar a base de tipos em `src/types`.

2. **Definir dados e modelos**
   - criar lista de bairros e seus valores de rota.
   - criar tipo para resumo diário e histórico.
   - [x] Centralizar os dados em arquivo próprio.

3. **Estruturar layout base**
   - montar a topbar com menu, logo e barra de ganho.
   - criar container principal mobile-first.
   - [x] Implementar shell da interface principal.

### Fase 2: Menu e navegação

4. **Implementar menu lateral**
   - criar painel de menu com as opções do projeto.
   - criar acionadores para cada seção.
   - [x] Implementar menu com navegação simples.

5. **Criar áreas de resumo e histórico**
   - definir componentes para resumo do dia e painel de histórico.
   - exibir métricas básicas com cards simples.
   - [x] Implementar visuais dos blocos de resumo.

### Fase 3: Rotas e seleção

6. **Implementar rota prioritária**
   - criar lista de 7 bairros principais.
   - permitir seleção visual desses bairros.
   - [ ] Implementar seleção dos bairros priorizados.

7. **Implementar visão completa de rotas**
   - criar botão “Ver todas as rotas”.
   - listar todos os bairros em ordem alfabética.
   - [ ] Implementar listagem completa.

8. **Calcular saídas e valores**
   - somar a rota selecionada;
   - calcular quantidade de pedidos e saídas;
   - incluir a diária fixa no ganho atual.
   - [ ] Implementar lógica de cálculo do ganho e totais.

### Fase 4: Qualidade e acabamento

9. **Persistir o estado local**
   - salvar os dados em `localStorage`.
   - garantir carregamento inicial correto.
   - [ ] Implementar persistência local.

10. **Ajustar mobile e UX**
    - validar espaçamento, contraste e usabilidade mobile.
    - corrigir bottlenecks visuais.
    - [ ] Ajustar layout para uso em celular.

11. **Revisar acessibilidade e finalização**
    - validar foco, botões, contraste e labels.
    - revisar lógica e acabamento final.
    - [ ] Revisar acessibilidade e polimento.

## 10. Definição de pronto

O MVP será considerado concluído quando:

- a tela principal estiver funcional em mobile;
- o menu, resumo e histórico estiverem visíveis;
- as rotas e bairros puderem ser selecionados;
- o cálculo dos ganhos e saídas funcionar corretamente;
- os valores estiverem persistidos localmente;
- a interface seguir a proposta visual de referência.

## 11. Observações importantes

- Como o projeto foi descrito em um brainstorm funcional, algumas decisões de UX podem ser refinadas durante a implementação.
- A parte de visual e branding pode ser ajustada para seguir o site de referência exatamente, mas o app deve manter consistência e simplicidade.
- A persistência local é recomendada para o MVP, porque o projeto ainda não define backend nem autenticação.

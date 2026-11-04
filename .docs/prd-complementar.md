# PRD complementar: Gestão Motoboy — versão desktop

## 1. Visão geral

Este documento complementa o [PRD do App Entregador](./prd.md) para transformar o projeto atual em um sistema desktop de gestão de entregas. A aplicação será usada pelo administrador para registrar saídas por entregador e consultar os valores e relatórios correspondentes.

A versão desktop preservará as funcionalidades e a identidade visual existentes, adaptando a organização da interface para telas maiores. O sistema acrescentará cadastro de entregadores, persistência centralizada em MySQL e uma API em Node.js.

## 2. Decisões confirmadas

- **Plataforma:** aplicação desktop para Windows e macOS.
- **Cliente desktop:** Electron, mantendo React, TypeScript, Vite e Tailwind CSS.
- **Backend:** Node.js com TypeScript e Fastify 5, expondo uma API REST JSON versionada em `/api/v1`.
- **Versão mínima de Node.js:** 22.12.0 para desenvolvimento, renderer e backend.
- **Autenticação:** token de sessão opaco e aleatório no cabeçalho Bearer, com duração de 12 horas; armazenado em memória no cliente, revogado no logout e exigindo novo login após reiniciar o app.
- **Sistemas operacionais alvo:** Windows 10 22H2 ou superior (x64) e macOS 12 ou superior (Intel e Apple Silicon); confirmar compatibilidade ao fixar a versão do Electron na fase de empacotamento.
- **URL da API:** `VITE_API_BASE_URL`, sem segredos, com exemplo em `.env.example`; em produção será definida pelo ambiente de empacotamento.
- **Fuso horário de negócio:** `America/Bahia`, correspondente à operação inicial em Salvador.
- **Provisionamento do administrador:** comando executado no servidor, solicitando a senha interativamente; não haverá senha padrão, conta seed com senha fixa ou segredo versionado.
- **Banco de dados:** MySQL compartilhado em servidor; o cliente desktop não se conecta diretamente ao banco.
- **Acesso:** login de administrador; não haverá cadastro público de contas.
- **Entregadores iniciais:** Mateus, João Vitor, Diego, Pedro e Convidado.
- **Gestão de entregadores:** o administrador poderá cadastrar, editar e desativar entregadores.
- **Relatórios:** períodos diário, semanal (segunda a domingo) e mensal (mês calendário).
- **Métricas:** cada bairro registrado em uma saída conta como um pedido; a diária de R$ 35,00 é contabilizada uma vez por entregador em cada dia com atividade registrada.
- **Dados legados:** não será necessária a importação dos dados atualmente guardados no `localStorage`.
- **Foco visual:** desktop, preservando as cores roxas e o tema escuro existentes, com a organização do layout modernizada.

## 3. Objetivos

1. Permitir que o administrador registre e acompanhe saídas de vários entregadores em um único sistema.
2. Garantir que cada saída, pedido e valor fique associado ao entregador correto.
3. Persistir os dados em um banco MySQL central, acessível pelos computadores autorizados.
4. Apresentar totais e relatórios confiáveis por dia, semana, mês e entregador.
5. Reaproveitar o domínio e a interface existentes sempre que isso não comprometer a experiência desktop ou a integridade dos dados.

## 4. Escopo

### Incluído

- Aplicativo desktop empacotado com Electron para Windows e macOS.
- Interface baseada no front-end React atual, reorganizada para desktop.
- Login de administrador.
- Cadastro inicial dos cinco entregadores definidos e manutenção administrativa de entregadores.
- Seleção explícita do entregador antes de registrar uma saída.
- Associação persistente entre entregador, saída e bairros selecionados.
- Consulta das rotas e respectivos valores.
- Seleção de rotas prioritárias e acesso à lista completa.
- Resumo do dia e relatórios diário, semanal e mensal.
- Banco MySQL compartilhado acessado somente pela API Node.js.
- Armazenamento centralizado de saídas, históricos, entregadores e configurações necessárias.
- Validação automatizada e documentação de instalação e execução para desenvolvimento.

### Fora do escopo desta versão

- Aplicativos móveis ou interface para os próprios entregadores.
- Sincronização direta entre computadores sem API central.
- Conexão do Electron diretamente ao MySQL.
- Integração com mapas, geolocalização, pagamentos ou serviços de entrega.
- Cadastro de clientes.
- Importação automática de dados do `localStorage` da versão atual.
- Múltiplos perfis e permissões administrativas; há apenas o perfil administrador no MVP.
- Atualização automática do aplicativo, salvo decisão posterior.
- Edição administrativa dos bairros e tarifas; a lista inicial permanece a já existente no projeto.

## 5. Usuários e principais fluxos

### Administrador

O administrador entra no sistema com suas credenciais, escolhe o entregador que está registrando, seleciona os bairros da saída, confirma o registro e consulta os resultados no resumo ou nos relatórios. Também pode cadastrar, editar ou desativar entregadores.

### Fluxo de uma saída

1. O administrador autentica-se.
2. Seleciona um entregador ativo.
3. Seleciona um ou mais bairros, vendo o valor de cada rota e o total da saída.
4. Registra a saída. O sistema grava o entregador, a data e hora, os bairros e os valores aplicados.
5. O administrador pode registrar outras saídas para o mesmo entregador ou alternar para outro.
6. O resumo e os relatórios são atualizados com os dados persistidos no servidor.

Uma seleção ainda não registrada pode ser alterada sem afetar saídas concluídas. Os rascunhos de seleção devem ser isolados por entregador e preservados ao alternar entre entregadores e ao reabrir o aplicativo.

## 6. Requisitos funcionais

### RF01 — Inicialização e navegação

- O aplicativo deve abrir em uma tela de login.
- Após autenticação válida, deve apresentar navegação para **Rotas**, **Resumo**, **Relatórios** e **Entregadores**.
- A navegação deve ser adequada ao espaço desktop, sem remover o suporte responsivo existente para janelas menores.
- O entregador atualmente selecionado deve permanecer visível durante o registro de rotas e ser distinguível dos demais.

### RF02 — Autenticação administrativa

- Apenas uma conta administrativa autenticada pode acessar os dados.
- Não deve existir cadastro público de contas.
- Credenciais inválidas ou falha na API devem produzir uma mensagem explícita e compreensível, sem simular sucesso.
- A senha deve ser armazenada no servidor usando hash apropriado; não pode ser guardada em texto puro nem embutida no cliente desktop.
- O mecanismo de criação inicial e recuperação da conta administrativa deve ser documentado para implantação.

### RF03 — Entregadores

- O banco deve ser inicializado com Mateus, João Vitor, Diego, Pedro e Convidado.
- O administrador poderá cadastrar, editar e desativar entregadores.
- A desativação deve preservar o histórico e impedir novos registros para aquele entregador. Registros antigos continuam consultáveis.
- A remoção física de entregadores com histórico não deve ser permitida pela interface.
- O nome “Convidado” é um registro inicial, não um modo anônimo nem um atalho para misturar entregadores.
- A inicialização dos dados deve ser idempotente: executar novamente as migrações ou seeds não pode duplicar os cinco registros.

### RF04 — Rotas

- A aplicação deve reaproveitar as rotas e tarifas existentes no projeto.
- A lista completa deve permanecer acessível e ordenada alfabeticamente.
- A seleção inicial deve exibir os sete bairros prioritários definidos na lista atual do código.
- O usuário poderá alternar entre a seleção prioritária e todas as rotas.
- Uma mesma rota não pode ser adicionada duas vezes à mesma saída; pode ser selecionada novamente em outra saída.
- Os valores devem ser exibidos em reais e somados sem erros de arredondamento.

### RF05 — Seleção de entregador e rascunho de saída

- O sistema deve exigir um entregador ativo selecionado antes de permitir o registro de uma saída.
- A seleção ainda não registrada pertence ao entregador selecionado, não ao usuário global do aplicativo.
- Ao alternar de entregador, a seleção em andamento deve ser preservada separadamente para cada entregador.
- O rascunho deve continuar disponível depois de fechar e reabrir o aplicativo, salvo se for registrado ou explicitamente limpo.
- O administrador poderá limpar o rascunho sem alterar saídas já registradas.

### RF06 — Registro de saídas

- Uma saída deve incluir identificador, entregador, data e hora de registro, bairros e valores unitários aplicados no momento do registro.
- Não é permitido registrar uma saída sem entregador ativo ou sem ao menos um bairro selecionado.
- Cada bairro da saída corresponde a um pedido para fins das métricas do MVP.
- O registro deve ser atômico: a saída e seus itens são gravados integralmente, ou nenhum deles é gravado.
- Após sucesso, a seleção daquela saída é limpa e a interface confirma o registro.
- Em caso de falha de rede ou do banco, os dados não podem ser apresentados como registrados; a seleção deve ser preservada para nova tentativa.

### RF07 — Valores e diária

- O ganho variável de uma saída é a soma dos valores dos bairros registrados nela.
- O ganho variável diário é a soma das saídas do entregador naquele dia.
- A diária fixa é de R$ 35,00 por entregador em cada dia com ao menos uma saída registrada, adicionada uma única vez por entregador e data.
- O total do dia por entregador é ganho variável mais uma diária fixa, quando aplicável.
- O total geral de uma data agrega os totais dos entregadores ativos e inativos que tenham atividade naquele período.
- Repetir consultas ou atualizar a tela não pode adicionar novamente a diária nem alterar os totais.
- A interface deve distinguir ganho variável, diária e total.

### RF08 — Resumo do dia

- O resumo deve permitir consultar um dia e apresentar:
  - pedidos (bairros registrados);
  - saídas registradas;
  - ganho variável;
  - diárias aplicadas;
  - total geral.
- Deve ser possível consultar o total de todos os entregadores e detalhar os números por entregador.
- O resumo deve ser derivado dos dados persistidos no servidor, não de valores fictícios ou exemplos.

### RF09 — Relatórios e histórico

- O relatório diário deve permitir selecionar uma data.
- O relatório semanal deve agrupar de segunda-feira a domingo e permitir selecionar a semana.
- O relatório mensal deve usar o mês calendário e permitir selecionar o mês.
- Os relatórios devem apresentar pedidos, saídas, ganho variável, diárias e total geral, com detalhamento por entregador.
- Deve ser possível filtrar um relatório para um entregador específico ou visualizar todos.
- Períodos sem atividade devem exibir zero e uma indicação clara de ausência de registros.
- Datas e limites de período devem seguir o fuso horário de negócio configurado no servidor; as datas de início e fim devem ser consistentes em todas as telas e consultas.
- O histórico deve ser ordenado do período mais recente para o mais antigo e não deve conter registros de demonstração.

### RF10 — Persistência e consistência

- MySQL é a fonte oficial dos dados compartilhados entre instalações.
- O cliente deve acessar dados exclusivamente pela API Node.js.
- As tarifas aplicadas devem ser preservadas nos itens da saída, para que relatórios históricos não mudem se a tabela de rotas for ajustada futuramente.
- Toda alteração de dados deve retornar sucesso ou erro explícito à interface.
- O sistema deve impedir duplicidade da diária por entregador e data, inclusive em registros concorrentes.
- As mudanças de esquema devem ser realizadas por migrações versionadas.

## 7. Requisitos de interface e experiência

- Manter a identidade visual escura em tons roxos do projeto.
- Modernizar a organização para aproveitar telas desktop; não apenas esticar o layout mobile atual.
- Exibir claramente o entregador selecionado e evitar ações acidentais no entregador errado.
- Dar destaque ao valor da saída em andamento e aos totais.
- Garantir estados visuais para carregamento, lista vazia, sucesso, erro de API e ausência de conexão.
- Manter contraste, navegação por teclado, foco visível, rótulos acessíveis e confirmação de ações destrutivas.
- Preservar usabilidade em janelas menores sem exigir layout exclusivamente desktop.

## 8. Requisitos técnicos e arquitetura

### Arquitetura proposta

```text
Aplicativo Electron (Windows/macOS)
  └── Renderer: React + TypeScript + Vite + Tailwind CSS
        └── API autenticada via HTTPS
              └── Backend Node.js + TypeScript + Fastify 5
                    └── MySQL compartilhado
```

Estrutura prevista no repositório:

```text
src/                         # Renderer React existente
  components/
  domain/
  features/
  services/api/
electron/                    # Processo principal e preload, adicionados na fase desktop
server/
  src/                       # API Fastify, domínio e persistência
  db/migrations/
  db/seeds/
```

As pastas `electron/` e `server/` serão criadas nas fases correspondentes; a Fase 1 organiza e testa a base do renderer sem antecipar implementações ainda sem contrato de persistência.

- O front-end atual deve ser reaproveitado e reorganizado, sem acesso direto ao banco.
- O backend deve usar Fastify 5 e expor a API REST JSON documentada em [api-contract.md](./api-contract.md).
- O cliente desktop deve conhecer apenas a URL da API e o token de sessão em memória; credenciais de banco ficam exclusivamente no servidor.
- A URL de desenvolvimento vem de `VITE_API_BASE_URL` em `.env.local`; o exemplo público fica em `.env.example`. O ambiente de empacotamento fornece a URL HTTPS de produção. URLs são configuração pública, não segredos.
- O servidor usa `America/Bahia` para definir as datas de negócio e agrupar relatórios.
- A sessão usa um token opaco gerado criptograficamente, com validade de 12 horas e revogação no logout. O servidor guarda o hash do token. O cliente não persiste tokens no `localStorage`; reiniciar o aplicativo exige autenticar novamente.
- CORS permite somente a origem local de desenvolvimento e a origem segura registrada pelo Electron; nunca usar `*`.
- O primeiro administrador é criado por comando administrativo executado no servidor, com senha inserida interativamente e armazenada somente como hash apropriado.
- No Electron, manter `contextIsolation` habilitado, desabilitar `nodeIntegration` no renderer e limitar a ponte preload a operações realmente necessárias.
- A API deve validar autenticação, autorização e os dados recebidos; erros devem usar respostas consistentes e não expor segredos, stack traces ou detalhes internos do banco.
- Segredos e configurações de banco devem ser fornecidos por configuração protegida do servidor, nunca versionados no repositório.
- Valores monetários devem ser armazenados como centavos inteiros ou tipo decimal exato, não como ponto flutuante.
- O servidor deve definir um fuso horário de negócio configurável e aplicar a mesma regra nos agrupamentos e fechamentos diários.
- A implantação deve incluir HTTPS entre cliente e API fora de um ambiente local de desenvolvimento.

### Modelo de dados mínimo sugerido

O modelo definitivo pode evoluir durante a implementação, preservando as regras de integridade abaixo:

- **admins:** identificador, nome opcional, login único, hash da senha, estado e datas de criação/atualização.
- **admin_sessions:** identificador, administrador, hash do token, expiração, revogação e datas de auditoria.
- **deliverers:** identificador, nome, estado ativo/inativo e datas de criação/atualização.
- **routes:** identificador estável, nome e valor atual em centavos.
- **trips:** identificador, entregador, data/hora de registro e datas de auditoria.
- **trip_routes:** saída, rota, nome e valor unitário copiados no registro.
- **daily_allowances** ou estrutura equivalente: entregador, data local de negócio e valor aplicado, com unicidade por entregador/data.
- **draft selections:** entregador e rotas selecionadas ainda não registradas, persistidas para recuperação do rascunho.

Usar chaves estrangeiras e índices adequados para relacionar entregadores, saídas e itens, consultar intervalos de datas e garantir unicidade da diária. Migrações e seeds não devem apagar dados existentes.

### Requisitos não funcionais

- A falha do serviço ou do banco deve ser comunicada claramente; nunca apresentar dados desatualizados como se fossem uma gravação bem-sucedida.
- Operações de registro de saída e seus itens devem usar transação.
- A API deve permitir evolução independente do cliente desktop.
- O projeto deve ter validação automatizada para regras financeiras, períodos de relatório, autorização e persistência.
- O renderer já deve manter uma camada simples de acesso à API; cada endpoint concreto será conectado junto à funcionalidade correspondente.
- O instalador deve ser gerado para Windows e macOS, com instruções para requisitos de assinatura e avisos do sistema operacional definidos para a distribuição.
- Estratégia de hospedagem, backup e restauração do MySQL deve ser documentada antes da produção.

## 9. Reaproveitamento do projeto atual

### Reaproveitar

- `src/data/routes.ts`: bairros, valores, prioridades e diária, após alinhar a fonte de dados local com a tabela inicial do banco.
- `src/types/routes.ts`: tipos do domínio, ampliados para incluir entregadores, saídas, autenticação e relatórios.
- Partes da composição visual e dos estilos em `src/App.tsx` e `src/index.css`.
- Regras de cálculo de rota como referência, movendo cálculos oficiais para funções de domínio e/ou API testáveis.
- Tailwind CSS, React, TypeScript e Vite no renderer.

### Adaptar ou substituir

- Substituir `localStorage` como fonte oficial por endpoints da API e persistência MySQL; usar armazenamento local apenas para preferências ou recuperação controlada de rascunhos, conforme o desenho implementado.
- Quebrar o componente principal em módulos de navegação, telas, componentes, serviços de API e funções de domínio.
- Substituir dados de histórico estáticos por consultas reais e agregadas no banco.
- Refazer o layout atualmente limitado a `max-w-md` para navegação, listas e painéis desktop.
- Adicionar estrutura Electron, processo principal e preload com configuração segura.
- Acrescentar backend, migrações de banco, autenticação e configuração de ambiente.

## 10. Critérios de aceite

1. O aplicativo instala e abre em Windows e macOS sem iniciar manualmente o Vite.
2. O login administrativo permite entrar com credenciais válidas e rejeita credenciais inválidas com mensagem apropriada.
3. A aplicação inicia com os cinco entregadores especificados, sem duplicá-los quando a inicialização é repetida.
4. O administrador pode cadastrar, editar e desativar entregadores; desativar alguém não apaga nem esconde seu histórico.
5. É impossível registrar uma saída sem selecionar um entregador ativo e pelo menos uma rota.
6. Toda saída concluída e seus itens ficam associados ao entregador selecionado e permanecem disponíveis após reiniciar o aplicativo.
7. O rascunho de cada entregador é independente e pode ser retomado após alternar de pessoa ou reiniciar a aplicação.
8. Os cálculos de pedidos e valores correspondem aos bairros registrados e às tarifas aplicadas no momento da saída.
9. A diária de R$ 35,00 é aplicada uma única vez por entregador com atividade em cada data de negócio; repetição de consultas e registros adicionais no mesmo dia não a duplicam.
10. Resumos diário, semanal e mensal usam, respectivamente, uma data, segunda a domingo e mês calendário.
11. Os relatórios mostram todos os entregadores ou um entregador filtrado, com pedidos, saídas, ganho variável, diária e total.
12. Datas e agrupamentos são consistentes com o fuso horário de negócio configurado.
13. Falhas do servidor ou banco não produzem confirmação falsa nem apagam a seleção ainda não registrada.
14. O renderer Electron não tem acesso direto ao banco nem às credenciais do servidor.
15. A interface mantém o tema roxo escuro, apresenta organização desktop e continua utilizável em janelas menores.
16. O lint, a verificação de tipos, a build, os testes de domínio/API e os testes de empacotamento passam conforme o pipeline definido.

## 11. Plano de implementação em tarefas progressivas

As tarefas estão ordenadas para entregar primeiro a base e os contratos, depois fatias completas de funcionalidade. Uma tarefa dependente deve começar após a validação da anterior.

### Fase 1 — Preparação e arquitetura

1. [x] **Registrar decisões técnicas e contratos**
   - [x] Definir a estrutura do repositório para renderer, processo Electron, API e migrações.
   - [x] Definir Fastify 5, token de sessão opaco, Node.js 22.12+, sistemas operacionais alvo e variável de configuração da URL da API.
   - [x] Definir o fuso `America/Bahia` e o provisionamento interativo e seguro do primeiro administrador.
   - [x] Documentar endpoints iniciais, formatos de dados e padrões de erro em [api-contract.md](./api-contract.md).

2. [x] **Organizar a base do projeto**
   - [x] Reaproveitar a aplicação Vite existente e preservar a execução web durante o desenvolvimento.
   - [x] Separar componentes de interface, seções funcionais, serviço de API, persistência provisória e regras de domínio.
   - [x] Configurar Node mínimo, lint, build e testes unitários de domínio com Vitest.

### Fase 2 — Persistência e API

> A API, migrações, seeds e testes de integração estão implementados. A execução contra um servidor MySQL real depende de configurar um banco isolado `_test`; esse serviço não está disponível no ambiente de desenvolvimento atual. A integração pode ser executada conforme as instruções do README.

3. [x] **Criar esquema MySQL e migrações**
   - [x] Definir tabelas, chaves estrangeiras, índices, unicidade da diária e armazenamento de valores em centavos.
   - [x] Criar migração versionada e seeds idempotentes usando uma fonte compartilhada para os bairros e valores iniciais.
   - [x] Adicionar teste de integração opcional que executa migrações e seeds repetidamente e verifica os registros iniciais; a execução real requer o banco isolado `_test`.

4. [x] **Implementar a fundação do backend**
   - [x] Criar configuração por ambiente e pool MySQL no servidor Node.js.
   - [x] Adicionar health check, CORS com lista explícita de origens, limite de tentativas de login, validação e tratamento centralizado de erros.
   - [x] Testar indisponibilidade da conexão, erros de requisição e integração de banco, sem expor detalhes internos.

5. [x] **Implementar autenticação administrativa**
   - [x] Criar comando de provisionamento inicial interativo, sem credenciais padrão ou segredos embutidos.
   - [x] Implementar senha com hash scrypt, sessão opaca com token aleatório, expiração de 12 horas e logout com revogação.
   - [x] Proteger endpoints e testar acesso não autenticado; adicionar teste de integração para login, sessão, logout e revogação.

6. [x] **Implementar API de entregadores e rotas**
   - [x] Consultar entregadores ativos e histórico de inativos.
   - [x] Implementar criação, edição e desativação sem remoção de registros relacionados.
   - [x] Expor rotas, tarifas e seleção dos bairros a partir da fonte de dados compartilhada.
   - [x] Adicionar validação, conflito de nomes e testes de integração para manutenção e preservação do histórico.

7. [x] **Implementar rascunhos e registro de saídas**
   - [x] Persistir rascunhos separados por entregador.
   - [x] Registrar saída e itens em uma única transação, preservando a tarifa aplicada e evitando diária duplicada sob concorrência.
   - [x] Rejeitar lista vazia, rotas repetidas/inativas, entregador inativo e dados inválidos.
   - [x] Adicionar testes de integração para rascunhos, saídas e aplicação única da diária.

8. [x] **Implementar resumo, diária e relatórios**
   - [x] Centralizar a diária de R$ 35,00 em centavos por entregador e aplicar no máximo uma por data de negócio.
   - [x] Implementar consultas diárias, semanais e mensais, com filtro por entregador.
   - [x] Aplicar limites de período no fuso `America/Bahia`.
   - [x] Testar limites de calendário, valores monetários e relatórios sem atividade.

### Fase 3 — Interface administrativa

9. [x] **Construir o shell desktop e autenticação**
   - [x] Criar navegação desktop para Rotas, Resumo, Relatórios e Entregadores.
   - [x] Implementar login, encerramento de sessão, carregamento, erros e ausência de conexão.
   - [x] Conectar a interface à API autenticada.

10. **Implementar gestão de entregadores**
    - [x] Exibir os cinco registros iniciais e estados ativos/inativos.
    - [x] Implementar formulários de cadastro e edição e ação de desativação com confirmação.
    - [ ] Validar atualização da lista e preservação do histórico (a lista é recarregada da API após cada alteração; falta a verificação manual na interface com saídas registradas).

11. [x] **Implementar fluxo de rotas por entregador**
    - [x] Adaptar seleção prioritária e lista completa existentes.
    - [x] Implementar seleção do entregador, rascunhos independentes, limpeza do rascunho e registro da saída.
    - [x] Exibir bairros, quantidade de pedidos e valor da saída antes da confirmação.
    - [x] Implementar estados de sucesso e falha sem descartar dados não registrados.

12. **Implementar resumo diário**
    - [x] Exibir valores gerais e por entregador para a data escolhida.
    - [x] Separar pedidos, saídas, ganho variável, diárias e total.
    - [ ] Confirmar que os valores vêm da API e correspondem às saídas salvas (leitura da API verificada; falta conferir manualmente após registrar saídas reais).

13. [x] **Implementar relatórios e histórico**
    - [x] Criar seleção de data, semana e mês calendário.
    - [x] Implementar filtro por entregador e visualização agregada.
    - [x] Exibir períodos sem dados e ordenar o histórico do mais recente para o mais antigo (histórico dos últimos 7 dias).

14. **Finalizar adaptação visual e acessibilidade**
    - [x] Substituir o layout estreito mobile por composição desktop coerente com o tema existente.
    - [ ] Validar diferentes dimensões de janela, contraste, teclado, foco, rótulos e confirmação de ações (rótulos, foco e confirmação implementados; falta a revisão visual manual).
    - [x] Corrigir estados de carregamento, vazio, erro e sucesso em todas as telas.

### Fase 4 — Aplicativo desktop e entrega

15. **Integrar Electron com segurança**
    - [x] Criar processo principal e preload mínimo.
    - [x] Manter isolamento de contexto e renderer sem acesso Node direto.
    - [x] Configurar a URL da API por ambiente sem incluir segredos (`VITE_API_BASE_URL` em build; origem `app://gestao` em `ALLOWED_ORIGINS`).
    - [x] Testar abertura, navegação, sessão e chamadas à API no aplicativo desktop (abertura e login com a API real confirmados pelo usuário).

16. **Configurar empacotamento Windows/macOS**
    - [ ] Gerar instaladores para os sistemas definidos (NSIS para Windows gerado; o DMG para macOS só pode ser gerado em um Mac).
    - [x] Definir ícones, nome, versão e diretórios de dados/configuração (ícone provisório em `build/icon.png`).
    - [x] Documentar assinatura, permissões e avisos de segurança necessários para distribuição.
    - [ ] Testar instalação limpa, atualização manual da versão e desinstalação sem apagar dados do servidor (manual).

17. **Endurecer, validar e documentar a implantação**
    - [ ] Executar lint, verificação de tipos, testes de domínio, API, banco e fluxo ponta a ponta (lint, tipos e testes passaram; faltam integração MySQL e fluxo ponta a ponta manual).
    - [ ] Validar instalação em Windows e macOS e comportamento com API indisponível (manual).
    - [x] Documentar variáveis de ambiente, provisionamento do administrador, aplicação de migrações, backup/restauração do MySQL e execução de desenvolvimento.
    - [x] Confirmar que nenhuma senha, chave, string de conexão ou dado real foi incluído no repositório.

## 12. Decisões técnicas a fechar no início da implementação

As decisões estruturais da Fase 1 foram registradas acima. Ainda dependem de informações de implantação e devem ser fechadas antes da publicação:

- Provedor de hospedagem da API e do MySQL e domínio/URL HTTPS de produção.
- Requisitos de assinatura e distribuição dos instaladores Windows/macOS.
- Política de recuperação da conta administrativa.
- Frequência, retenção e responsável pelos backups e testes de restauração.

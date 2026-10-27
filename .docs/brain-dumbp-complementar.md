
## Projeto: Gestão Motoboy
Um projeto para gerir cada corrida dos motoboy, diarias, semanais e mensais. Tendo um relatorio completo.

### Aspectos tecnicos
O projeto vai ser completo agora. Vai ter o front ja existente com essas mesmas tecnologias, vai permanecer. Vai adicionar o backend com o node.js e o banco de dados mysql.


### Aspectos visuais
As cores irá permanecer desse jeito mesmo. Só ajuste para uma forma moderna a organização do layout. Nosso foco aqui é o Desktop.

As funcionalidades até então vai podem deixar essas.

Quero que adicione as seguintes funcionalidades "Entregadores" e dentro dela adicionar o nome de 5 entregadores: Mateus, João vitor, Diego, Pedro e convidado.

Como será um sistema que é do administrador, quando o administrador clicar em algum do entregador e selecionar as rotas, as rotas selecionadas irá contabilizar somente para esse entregador e ser salvo no banco de dados.




### Informações importantes 



O que pode ser reaproveitado na versão desktop
Com pouca ou nenhuma alteração:

Os dados fixos de bairros, seus valores e a diária em routes.ts.
Os tipos do domínio em routes.ts.
A lógica de selecionar bairros, calcular valores e agregar saídas, atualmente em App.tsx.
Boa parte da interface React e dos estilos. Como o app já roda no navegador, é possível avaliar um invólucro desktop que hospede a aplicação web, mantendo React e TypeScript.
Com adaptação provável:

Layout: hoje a interface é estreita e centrada (max-w-md), própria de celular. Em desktop, será preciso definir como aproveitar a área maior — por exemplo, reorganizar os painéis e repensar navegação e densidade das listas.
Persistência: localStorage atende ao navegador atual, mas os requisitos precisam definir se a versão desktop continuará com armazenamento local, migrará para arquivos ou usará banco local. Backup, restauração e migração dos dados existentes também devem ser decididos.
Inicialização e empacotamento: o HTML e a entrada do Vite foram feitos para navegador. A distribuição como aplicativo desktop exigirá uma estratégia de empacotamento e ajustes de inicialização e atualização.
Acesso a recursos do sistema: atalhos, notificações, abertura de arquivos, impressão ou integração com a bandeja do sistema não existem hoje; se forem requisitos, precisam de implementação específica.
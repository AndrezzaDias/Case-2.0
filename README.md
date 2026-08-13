#### 🏁 Automação - Autódromo

Projeto de automação de testes E2E utilizando **Playwright**.

---
##### Pré-requisitos

- Node.js 18+
- npm

---

##### Instalação
```bash
npm install
npx playwright install chromium
```

---

##### Configuração (`.env`)

Crie um `.env` na raiz (nunca committar — já está no `.gitignore`):

```bash
EMAIL="seu-email@exemplo.com"
PASSWORD="sua-senha"
BASE_URL="https://admin.autodromo.com.br"
```

⚠️ **Aspas são obrigatórias** se a senha tiver `#`, `%` ou outros caracteres
especiais — o `dotenv` trata `#` como início de comentário mesmo sem espaço
antes, e sem aspas o valor é truncado silenciosamente (ex.: `V9#H@5o12caB` viraria
só `V9`).

`BASE_URL` aponta para o **admin** (login, contas, painel de controle etc.) —
hoje a suíte roda **só contra produção** (`https://admin.autodromo.com.br`), que
também é o valor default em `playwright.config.ts` caso a variável não seja
definida. O teste de envio de lead (`envioDeLead.spec.ts`) navega separadamente
para a URL pública do site de teste em produção (hardcoded no spec, não vem do
`.env` — é uma URL fixa do site "Site do Zero").

---

#### Como rodar os testes

Headless (sem interface, padrão):
```bash
npx playwright test
```

Com interface gráfica (útil pra acompanhar/debugar):
```bash
HEADED=1 npx playwright test --headed
```

Interface interativa do Playwright (UI mode):
```bash
npx playwright test --ui
```

Ver o relatório da última execução:
```bash
npx playwright show-report
```

Rodar um spec específico:
```bash
npx playwright test tests/login/login.spec.ts
npx playwright test tests/contas/sites/novoSite.spec.ts
npx playwright test tests/contas/unidades/novaUnidade.spec.ts
npx playwright test tests/contas/leads/envioDeLead.spec.ts
npx playwright test tests/contas/conteudos/ordenacaoModeloNoSite.spec.ts
npx playwright test tests/contas/conteudos/ordenacaoVersaoNoSite.spec.ts
```

Rodar uma pasta inteira:
```bash
npx playwright test tests/layout/
npx playwright test tests/contas/
npx playwright test tests/contas/conteudos/
```

Rodar sem retry (útil ao iterar em specs que criam dados reais — evita
duplicar leads/unidades/sites a cada tentativa que falha):
```bash
npx playwright test --retries=0
```

---
## 📁 Estrutura do Projeto
```
Case-2.0/
├── tests/
│   ├── global-setup.ts          ← login único, salva sessão em tests/auth-state.json
│   ├── login/
│   │   └── login.spec.ts        ← roda SEM sessão salva (testa o próprio login)
│   ├── layout/
│   │   ├── sidebarAreaAdministrativa.spec.ts
│   │   ├── sidebarWorkspaceSite.spec.ts
│   │   └── sidebarPainelDeControle.spec.ts
│   ├── contas/
│   │   ├── contas.spec.ts
│   │   ├── sites/
│   │   │   └── novoSite.spec.ts
│   │   ├── unidades/
│   │   │   └── novaUnidade.spec.ts
│   │   ├── leads/
│   │   │   └── envioDeLead.spec.ts
│   │   └── conteudos/
│   │       ├── ordenacaoModeloNoSite.spec.ts
│   │       └── ordenacaoVersaoNoSite.spec.ts
│   └── fixtures/
│       └── imagem-teste.png
├── support/
│   └── helpers.ts                ← login, navegação, drag-and-drop e leitura de painéis reutilizáveis
├── playwright.config.ts
├── .env                          ← não versionado
├── .gitignore
└── package.json
```

---

##### Helpers (`support/helpers.ts`)

| Helper | Descrição |
|---|---|
| `login(page)` | Realiza login com as credenciais do `.env` |
| `irParaContas(page)` | Vai para `/#/contas` |
| `acessarContaTeste(page)` | Busca e acessa a conta "Testes Automatizados QA [Não Alterar]" |
| `acessarPainelDoSite(page)` | Acessa a conta de teste e entra no Painel de Controle do site "Site do Zero" |
| `abrirPrimeiraEntrada(page)` | Numa listagem de conteúdo (CMS), espera o conteúdo real carregar (não o skeleton) e clica no nome da 1ª entrada pra abrir a edição |
| `abrirDetalhesDoLead(page, nome)` | Busca um lead pelo nome na listagem de Leads e abre o painel lateral de detalhes, já expandindo "Mais detalhes" |
| `lerCampoDoLead(page, label)` | Lê o valor de um campo do painel de detalhes do lead (ex.: "Equipe", "Unidade") |
| `arrastarLinhaDaTabela(page, origem, destino)` | Reordena uma linha de tabela em modo de ordenação (`@hello-pangea/dnd`) via **drag por teclado** — ver nota abaixo |

---

##### Sobre `global-setup.ts` e sessão salva

O login roda **uma vez** antes de toda a suíte (`globalSetup` no `playwright.config.ts`)
e salva o estado em `tests/auth-state.json`, reaproveitado por todos os specs do
projeto `chromium` (exceto `login.spec.ts`, que roda sem sessão salva de propósito).
Isso evita logar de novo em cada teste — mas também significa que, se as credenciais
do `.env` estiverem erradas, **toda a suíte falha no setup**, não em um teste
específico.

Para debugar visualmente o que acontece no login (ou em qualquer spec), rode com
`HEADED=1` — o `global-setup.ts` só abre o Chromium visível quando essa variável
está definida; sem ela, roda headless mesmo passando `--headed` na CLI (o
`--headed` da CLI não afeta um browser aberto manualmente dentro do
`global-setup.ts`, só os browsers criados pelas fixtures do Playwright). O login
digita caractere por caractere (`pressSequentially`, delay baixo) em vez de
`.fill()` direto, pra não parecer um preenchimento instantâneo de bot.

`login.spec.ts` abre o navegador **uma única vez** (`test.beforeAll`) pro
describe inteiro — cada cenário só limpa localStorage/cookies e recarrega a
mesma página (`page.reload()`) em vez de relançar o browser por teste. O
cenário de sucesso chama a função `login()` reutilizável de `support/helpers.ts`,
em vez de duplicar os passos de preenchimento.

---

##### Sobre `arrastarLinhaDaTabela` (drag-and-drop por teclado)

As tabelas de conteúdo do admin usam `@hello-pangea/dnd` para drag-and-drop de
linhas (modo "Ordenar apresentação"). **Simular o drag com mouse sintético do
Playwright não funciona de forma confiável com essa lib** — o sensor de drag dela
não é acionado por eventos de mouse gerados programaticamente.

A solução é usar o **drag por teclado**, que a lib suporta nativamente por
acessibilidade: focar a célula com o ícone de grip, `Space` levanta o item,
`ArrowDown`/`ArrowUp` move uma posição por vez, `Space` solta. É o caminho
suportado oficialmente pra automação dessas libs.

Outro detalhe: clicar em "Ordenar apresentação" também reseta a paginação da
tabela (refetch), então o texto do alerta "Modo de ordenação ativo." pode ficar
visível um instante *antes* da coluna de drag handle terminar de renderizar. Os
specs que usam essa função esperam pelo ícone (`svg.lucide-grip-vertical`) como
sinal de que a tabela já está pronta, em vez de confiar só no texto do alerta.

---

##### Armadilhas conhecidas ao escrever novos specs

- **Skeleton de loading usa a mesma estrutura da tabela real.** `<TableLoading>`
  renderiza `table/tbody/tr` com `<Skeleton>` vazio no lugar do texto — um
  `.toBeVisible()` na linha passa mesmo sem dado real carregado ainda. Espere o
  **texto** ficar não-vazio (`expect.poll`), não só o elemento aparecer. Ver
  `abrirPrimeiraEntrada`.
- **Não clique na linha inteira (`<tr>`) pra navegar.** A 1ª coluna (checkbox
  ou drag handle) e colunas com `Switch` (ex.: "Status no site") chamam
  `stopPropagation` — o clique no centro do `<tr>` pode cair nelas e não
  disparar o `rowOnClick`. Clique no **nome/título** da entrada (texto sempre
  clicável e sempre presente).
- **Campos de busca têm debounce** (500ms nos Leads, ex.: `useLeads.tsx`) —
  filtrar e clicar imediatamente pode acertar a posição de uma linha da
  listagem *anterior* (ainda não substituída pelo refetch) e abrir/selecionar o
  item errado. Espere um pouco depois do `.fill()` antes de interagir com os
  resultados.
- **Texto repetido no DOM não é seguro pra localizar por `getByText` sem
  `.first()`/filtro.** Ex.: o título "Detalhes da conversão" existe 2x (heading
  de acessibilidade oculto do Radix Sheet + o header visível, mesmo texto); o
  valor de um campo pode coincidir com o *label* de outro (ex.: campo cru
  "Unit Name" com valor "Unidade", mesmo texto do label "Unidade" que você
  está tentando ler). Prefira mirar uma classe/estrutura exclusiva do elemento
  certo em vez de só o texto solto. Ver `lerCampoDoLead`.
- **Seções colapsadas por padrão escondem campos.** No painel de detalhes do
  lead, "Unidade" e outros campos "extra" só aparecem depois de clicar em
  "Mais detalhes" (existem 2 botões com esse nome na tela — o do histórico do
  lead é outro; pegue o `.first()`).
- **Reflow depois de uma ação pode deixar o próximo elemento instável.**
  Excluir um item de uma tabela dispara refetch/reflow; abrir um dropdown de
  ação imediatamente depois no item seguinte pode fazê-lo fechar sozinho no
  meio do clique ("element is not stable" / "detached from the DOM"). Um
  pequeno `waitForTimeout` entre as duas ações resolve.
- **Dados gerados por `faker` precisam ser realmente únicos entre execuções**
  (nome **e** telefone, não só nome) — vários specs criam registros reais em
  produção (leads, unidades, sites), e duplicidade pode causar ambiguidade nos
  seletores de um teste seguinte.

---

##### Configurações relevantes (`playwright.config.ts`)

| Opção | Motivo |
|---|---|
| `ignoreHTTPSErrors: true` | Evita falha por certificado em ambientes de preview |
| `navigationTimeout: 120000` / `expect.timeout: 15000` | Login via Cognito real (sem mock) é mais lento que uma navegação comum |
| `retries: 1` | Absorve flakiness pontual de rede sem mascarar falha real — mas duplica efeitos colaterais (leads/unidades criados) em specs que falham na 1ª tentativa; use `--retries=0` ao iterar |
| `args: ['--disable-blink-features=AutomationControlled']` | Reduz a chance de scripts de terceiros (antibot, analytics) tratarem a sessão como bot |

---

#### Cenários de Teste
---
##### Feature: Login
`tests/login/login.spec.ts`
```gherkin
Feature: Login no sistema

  Como um usuário cadastrado
  Quero realizar login na plataforma
  Para acessar a área administrativa

  Scenario: Login com sucesso
    Given que estou na página de login
    When preencho o campo de e-mail com um e-mail válido
    And preencho o campo de senha com uma senha válida
    And clico no botão de entrar
    Then devo ser redirecionado para a página de contas
    And a URL deve conter "/contas"

  Scenario: Login com senha incorreta
    Given que estou na página de login
    When preencho o campo de e-mail com um e-mail válido
    And preencho o campo de senha com uma senha inválida
    And clico no botão de entrar
    Then devo ver uma mensagem de erro

  Scenario: Login com campos vazios
    Given que estou na página de login
    When clico no botão de entrar sem preencher os campos
    Then devo ver uma mensagem de erro
```

---

##### Feature: Sidebar - Área Administrativa
`tests/layout/sidebarAreaAdministrativa.spec.ts`
```gherkin
Feature: Validação da sidebar da Área Administrativa

  Como um usuário autenticado
  Quero ver todos os elementos da sidebar administrativa
  Para garantir que nada quebrou em um deploy

  Scenario: Exibição do logo e label
    Given que estou logado na plataforma
    Then devo ver o logo da Autódromo
    And devo ver o label "Área Administrativa"

  Scenario: Exibição dos itens principais do menu
    Then devo ver os itens Contas, Administradores, Tipos de conteúdo, Integradores e Paddock

  Scenario: Exibição do menu Templates com seus submenus
    When clico no menu "Templates"
    Then devo ver os itens Sites, Páginas e Módulos

  Scenario: Exibição da seção Outros
    Then devo ver os itens Central de Ajuda e Sair
```

##### Feature: Sidebar - Workspace do Site
`tests/layout/sidebarWorkspaceSite.spec.ts`
```gherkin
Feature: Validação da sidebar de Workspace e da tela de Sites

  Como um usuário autenticado em uma conta
  Quero ver todos os elementos da sidebar de Workspace
  Para garantir que nada quebrou em um deploy

  Scenario: Exibição dos itens do menu Workspace
    Given que acessei a conta de teste
    Then devo ver os itens Sites, Conteúdos, Unidades, Configurações e Integradores

  Scenario: Exibição do menu Leads com seus submenus
    When clico no menu "Leads"
    Then devo ver os itens Listagem e Equipes

  Scenario: Exibição dos itens da Área Administrativa
    Then devo ver os itens Contas, Administradores, Templates e Paddock

  Scenario: Exibição da seção Outros
    Then devo ver o item Central de Ajuda

  Scenario: Exibição dos elementos da tela de Sites
    Then devo ver o título, o botão "Novo site", a busca, os filtros e o card do site existente
```

##### Feature: Sidebar - Painel de Controle do Site
`tests/layout/sidebarPainelDeControle.spec.ts`
```gherkin
Feature: Validação da sidebar do Painel de Controle de um site

  Como um usuário autenticado
  Quero ver todos os elementos da sidebar do Painel de Controle
  Para garantir que nada quebrou em um deploy

  Scenario: Exibição do nome do site e itens de configuração
    Given que acessei o Painel de Controle do site de teste
    Then devo ver o nome do site e os itens Painel de controle, Conteúdos, Informações, Unidades, WhatsApp, Integrações e Domínio

  Scenario: Exibição do menu Formulários com seus submenus
    When clico no menu "Formulários"
    Then devo ver os itens Cookies, Scripts e Ações sensíveis

  Scenario: Exibição da seção Global
    Then devo ver os itens Header e Footer
```

---

##### Feature: Contas (Smoke Test)
`tests/contas/contas.spec.ts`
```gherkin
Feature: Consistência da tela de Contas

  Como um usuário autenticado
  Quero garantir que os números e a listagem de contas carregam corretamente
  Para pegar quebras em um deploy

  Scenario: Consistência do total de contas
    Given que estou logado na plataforma
    Then o valor de "Total de contas" deve ser igual à soma de "Contas de clientes" e "Total de contas de teste"

  Scenario: Carregamento da tabela de contas
    Then a tabela de contas deve conter ao menos uma linha
```

---

##### Feature: Criar site
`tests/contas/sites/novoSite.spec.ts`
```gherkin
Feature: Criação e exclusão de site

  Como um usuário autenticado
  Quero criar um novo site do zero
  Para garantir que o fluxo de criação de sites funciona

  Scenario: Criar e excluir um site com sucesso
    Given que acessei a conta de teste
    When clico em "Novo site"
    And preencho o título do site
    And avanço para a próxima etapa
    And seleciono o template vazio
    Then devo ser redirecionado para o editor do site ("/builder")
    And devo ver "Personalize seu Header"
    When volto para o Painel de Controle
    Then o site deve aparecer com o nome correto
    When excluo o site criado, confirmando o nome
    Then devo ver a mensagem de exclusão com sucesso
```

##### Feature: Nova Unidade
`tests/contas/unidades/novaUnidade.spec.ts`
```gherkin
Feature: Cadastro, duplicação e exclusão de Unidade

  Como um usuário autenticado
  Quero cadastrar uma unidade com todos os dados obrigatórios
  Para garantir que o fluxo de criação de unidades funciona

  Scenario: Cadastrar, duplicar e excluir uma unidade com sucesso
    Given que acessei a conta de teste e a tela de Unidades
    When preencho as etapas de Informações básicas, Localização e Horários/Contato
    And envio o formulário
    Then a unidade deve aparecer na listagem
    When duplico a unidade
    Then a cópia deve aparecer na listagem
    When excluo a cópia e depois a unidade original
    Then nenhuma das duas deve aparecer na listagem
```

> Entre excluir a cópia e excluir a original há um pequeno `waitForTimeout`:
> a tabela ainda está reagindo (refetch) à exclusão anterior quando a próxima
> interação já começa, e o dropdown de ação do item seguinte fecha sozinho no
> meio do clique sem essa pausa.

##### Feature: Envio de Lead
`tests/contas/leads/envioDeLead.spec.ts`
```gherkin
Feature: Envio de lead pelo site público

  Como um visitante do site
  Quero preencher o formulário de conversão de lead (Formulário 2.0 ou
  Formulário personalizável)
  Para que meus dados cheguem até a equipe comercial com equipe e unidade
  corretas

  Scenario: Formulário 2.0 — enviar lead com sucesso
    Given que estou no site público de teste (preview-v2, produção)
    When aceito os cookies, se aparecerem
    And preencho Nome, E-mail, Telefone e marco preferência de contato
    And clico em "Enviar"
    Then a requisição POST para crmv3.autodromo.com.br/conversions deve
      retornar sucesso (200-202)
    And o payload da requisição deve conter "teamId" e "unit" preenchidos
    And devo ver a mensagem "Obrigado!"
    When acesso a listagem de Leads no painel admin e abro o lead pelo nome
    Then o painel de detalhes deve mostrar "Equipe" e "Unidade" preenchidos

  Scenario: Formulário personalizável — enviar lead com sucesso
    Given que estou no site público de teste (preview-v2, produção)
    When aceito os cookies, se aparecerem
    And preencho Nome, E-mail, Telefone e marco preferência de contato
    And clico em "Enviar"
    Then a requisição POST para crmv3.autodromo.com.br/conversions deve
      retornar sucesso (200-202)
    And o payload da requisição deve conter "teamId" e "unit" preenchidos
    And devo ver a mensagem "Mensagem enviada com sucesso!"
    When acesso a listagem de Leads no painel admin e abro o lead pelo nome
    Then o painel de detalhes deve mostrar "Equipe" e "Unidade" preenchidos
```

> **Contexto**: a página tem 2 formulários de conversão distintos, identificados
> por um texto que só existe dentro de cada um (não pelo botão "Enviar" — os
> dois compartilham a mesma classe do styled-components, mesmo componente
> `Button` reaproveitado). Cada formulário tem sua própria mensagem de sucesso.
> A verificação de "teamId"/"unit" no payload nasceu de um bug real: o
> Formulário personalizável não enviava "unit", só "teamId" — foi corrigido, e
> este teste é a regressão. O formulário personalizável também dispara uma
> request extra para uma URL malformada antes da real (bug conhecido e
> separado, não verificado por este teste); o filtro pelo domínio do crm-api
> ignora essa request.

##### Feature: Ordenação de Conteúdo — Modelo dentro de um Site
`tests/contas/conteudos/ordenacaoModeloNoSite.spec.ts`
```gherkin
Feature: Ordenação por site da coleção Modelo

  Como um usuário autenticado no Painel de Controle de um site
  Quero reordenar os itens de "Modelo" e salvar
  Para garantir que a ordenação por site (campo site_order) continua funcionando

  Scenario: Reordenar dois itens, salvar, e confirmar que persistiu
    Given que acessei o Painel de Controle do site de teste
    And entrei na coleção "Modelo" em Conteúdos
    When ativo o modo "Ordenar apresentação"
    And arrasto o 1º item para a 2ª posição (via teclado)
    And clico em "Salvar mudanças"
    Then a requisição PATCH /content-entries/reorder deve retornar 200
    And devo ver a mensagem "Ordenação salva com sucesso!"
    And a ordem dos dois primeiros itens deve estar trocada (checagem imediata)
    When recarrego a página
    Then a nova ordem deve persistir (checagem contra o servidor, não só a UI)
    When desfaço a troca e salvo novamente
    Then a ordem original deve ser restaurada, também confirmada após reload
```

##### Feature: Ordenação de Conteúdo — Versão dentro de um Site
`tests/contas/conteudos/ordenacaoVersaoNoSite.spec.ts`
```gherkin
Feature: Ordenação por site da relação Versão (filha de Modelo)

  Como um usuário autenticado no Painel de Controle de um site
  Quero reordenar as Versões de um Modelo específico e salvar
  Para garantir que a ordenação por site também funciona um nível mais
  profundo na hierarquia (Modelo → Versão)

  Scenario: Reordenar duas versões, salvar, e confirmar que persistiu
    Given que acessei o Painel de Controle do site de teste
    And entrei na coleção "Modelo" em Conteúdos
    And abri um Modelo específico (ex.: "Hornet 500 2025")
    And entrei na aba da relação "Versões"
    When ativo o modo "Ordenar apresentação"
    And arrasto o 1º item para a 2ª posição (via teclado)
    And clico em "Salvar mudanças"
    Then a requisição PATCH /content-entries/reorder deve retornar 200
    And devo ver a mensagem "Ordenação salva com sucesso!"
    And a ordem dos dois primeiros itens deve estar trocada (checagem imediata)
    When recarrego a página
    Then a nova ordem deve persistir (checagem contra o servidor, não só a UI)
    When desfaço a troca e salvo novamente
    Then a ordem original deve ser restaurada, também confirmada após reload
```

> **Contexto**: regressão de um bug de produção onde reordenar "Modelo" (e,
> mais profundamente, "Versão") dentro de um site retornava `409 Conflict`
> ("campo site_order não provisionado para este tipo de conteúdo"). Modelo e
> Versão são content types `general` — a ordenação *por site* grava a posição
> num `ContentField` do tipo `site_order` (não na coluna nativa da entry), e
> esse campo precisa estar provisionado no content type. O bug foi corrigido
> diretamente no banco; estes testes garantem que o fluxo continua
> funcionando — inclusive que a ordem realmente **persiste** no servidor após
> um reload, não só no estado otimista da UI logo após salvar.

---

#### Dependências

| Pacote | Versão | Descrição |
|---|---|---|
| `@playwright/test` | `^1.62.1` | Framework de testes E2E |
| `@faker-js/faker` | `^9.9.0` | Geração de dados aleatórios |
| `dotenv` | `^17.4.2` | Carrega `EMAIL`/`PASSWORD`/`BASE_URL` do `.env` |

---

#### CI (`.github/workflows/playwright.yml`)

Roda em push/PR para `main` e via `workflow_dispatch` (com input opcional `spec`
pra rodar um arquivo específico). Usa os secrets `EMAIL_PRODUCAO`,
`SENHA_PRODUCAO` e `PRODUCAO_URL` — a suíte roda **contra produção**. Em caso de
falha, sobe o relatório do Playwright e screenshots como artifacts.

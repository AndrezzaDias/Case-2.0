import { Page, expect } from '@playwright/test'

export async function login(page: Page) {
  await page.goto('/#/login')
  await page.locator('[data-cy="email-input"]').fill(process.env.EMAIL!)
  await page.locator('[data-cy="password-input"]').fill(process.env.PASSWORD!)
  await page.locator('[data-cy="enter-button"]').click()
  await expect(page.locator('[data-cy="Contas-sidebar-button"]')).toBeVisible({ timeout: 120000 })
}

export async function irParaContas(page: Page) {
  await page.goto('/#/contas')
  await expect(page.locator('[data-cy="Contas-sidebar-button"]')).toBeVisible()
}

export async function acessarContaTeste(page: Page) {
  await irParaContas(page)
  await page.locator('.md\\:gap-0 > :nth-child(1) > .relative > .flex')
    .fill('Testes Automatizados QA [Não Alterar]')
  await page.waitForTimeout(1000)
  await page.locator('.min-w-\\[200px\\] > .items-center').click()
}

export async function acessarPainelDoSite(page: Page) {
  await acessarContaTeste(page)
  await page.locator('.p-6', { hasText: 'Site do Zero' })
    .getByRole('button', { name: 'Painel de Controle' })
    .click()
}

// Abre a 1ª linha de uma listagem de conteúdo (navega pra edição do item).
// Clica no texto do nome/título da entrada em vez de uma coluna por posição:
// colunas como checkbox/drag handle (1ª) e Switch (ex.: "Status no site")
// chamam stopPropagation e não disparam o rowOnClick da tabela, e a posição
// das colunas varia por content type — o nome é sempre clicável e sempre
// existe.
//
// O `<TableLoading>` (skeleton) usa a MESMA estrutura table/tbody/tr da
// tabela real, só com <Skeleton> vazio no lugar do texto — então a linha já
// está "visível" antes do conteúdo real chegar. Por isso espera o texto da
// 1ª linha ficar não-vazio (poll), não só o elemento aparecer.
export async function abrirPrimeiraEntrada(page: Page) {
  const primeiraLinha = page.locator('table tbody tr').first()

  await expect.poll(async () => (await primeiraLinha.innerText()).trim(), { timeout: 30000 }).not.toBe('')

  const nome = (await primeiraLinha.innerText()).split('\n')[0]
  await primeiraLinha.getByText(nome, { exact: true }).first().click()
  await expect(page).toHaveURL(/\/editar\//, { timeout: 15000 })
}

// Busca o lead pelo nome na listagem de Leads e abre o painel lateral de
// detalhes (clicar na linha define ?leadId= na URL, que abre o Sheet).
export async function abrirDetalhesDoLead(page: Page, nome: string) {
  await page.locator('input[placeholder="Pesquisar"]').fill(nome)
  // A busca tem debounce de 500ms (useLeads.tsx) antes de refazer a query —
  // sem esperar, o clique pode cair na posição de uma linha da listagem
  // anterior (que ainda não foi substituída) e abrir outro lead.
  await page.waitForTimeout(700)
  // Clica no nome, não na linha inteira — a coluna de checkbox (1ª) chama
  // stopPropagation pra não abrir o painel ao selecionar em massa, e o centro
  // do <tr> inteiro pode cair nela.
  await page.getByRole('cell', { name: nome, exact: true }).click()
  // "Detalhes da conversão" existe 2x no DOM (título de acessibilidade oculto
  // do Radix Sheet + o header visível, com o MESMO texto) — espera o campo
  // "Equipe" em vez disso: só existe depois do painel abrir e os dados
  // carregarem, e é sempre visível.
  await expect(page.getByText('Equipe', { exact: true })).toBeVisible()

  // "Unidade" fica na seção de detalhes extras, colapsada por padrão
  // (ConversionExtraDetails) — precisa expandir "Mais detalhes" antes de
  // conseguir ler o campo. Existe um 2º botão "Mais detalhes" mais abaixo
  // (histórico do lead) — o 1º é sempre o da seção de detalhes.
  await page.getByRole('button', { name: 'Mais detalhes' }).first().click()
  // .first(): nessa conta de teste o valor do campo "Unidade" também é
  // literalmente "Unidade" (nome da unidade cadastrada), então o texto
  // combina com o rótulo e o valor ao mesmo tempo.
  await expect(page.getByText('Unidade', { exact: true }).first()).toBeVisible()
}

// Lê o valor de um campo do painel de detalhes do lead (ex.: "Equipe",
// "Unidade") — label e valor são divs irmãs dentro do mesmo container
// (ConversionDetailsGrid/ConversionExtraDetails), sem atributo dedicado pro
// valor. Não dá pra achar o container só pelo texto do label: parâmetros
// custom não-curados (ex.: "unit_name") aparecem como campo cru na mesma
// tela, e o VALOR deles pode coincidir com o label que estamos procurando
// (ex.: campo "Unit Name" com valor "Unidade"). Por isso mira a classe
// exclusiva do label (text-muted-foreground) em vez de texto solto, sobe até
// o container w-44 e lê especificamente a classe exclusiva do valor
// (text-foreground) dentro dele.
export async function lerCampoDoLead(page: Page, label: string): Promise<string> {
  const labelDiv = page
    .locator('div.text-muted-foreground.text-sm.font-medium.leading-5')
    .filter({ hasText: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) })
    .first()
  const container = labelDiv.locator('xpath=ancestor::div[contains(concat(" ", normalize-space(@class), " "), " w-44 ")][1]')
  const valorDiv = container.locator('div.text-foreground.text-sm.font-normal.leading-5').first()
  return (await valorDiv.innerText()).trim()
}

// Arrasta a linha `indiceOrigem` para a posição `indiceDestino` numa tabela em
// modo de ordenação (@hello-pangea/dnd). Usa o drag por teclado da própria lib
// (Space levanta, Arrow move uma posição, Space solta) em vez de simular mouse
// — eventos de mouse sintéticos do Playwright não disparam o sensor de drag
// dessa lib de forma confiável; teclado é o caminho suportado oficialmente
// para automação (a lib é acessível por teclado por padrão).
export async function arrastarLinhaDaTabela(page: Page, indiceOrigem: number, indiceDestino: number) {
  const handle = page.locator('table tbody tr').nth(indiceOrigem).locator('td').first()

  await handle.focus()
  await handle.press('Space')
  await page.waitForTimeout(300)

  const passos = Math.abs(indiceDestino - indiceOrigem)
  const tecla = indiceDestino > indiceOrigem ? 'ArrowDown' : 'ArrowUp'
  for (let i = 0; i < passos; i++) {
    await handle.press(tecla)
    await page.waitForTimeout(300)
  }

  await handle.press('Space')
  await page.waitForTimeout(300)
}

import { test, expect, Page } from '@playwright/test'

const URL_PAINEL_DE_CONTROLE = 'https://admin.autodromo.com.br/#/contas/802abede-c82e-4db7-af8e-8d985d82c6f0/sites/aeb4fd50-f392-446e-baa2-8c11c8693ac0/painel-de-controle?page=1'

// Publica a Página Inicial e abre o site publicado a partir do botão "Acessar
// página" do builder (em vez de uma URL fixa) — assim o teste sempre navega
// pro site de verdade que acabou de ser publicado, e não teria como divergir
// se o domínio de preview mudar.
async function publicarEAcessarSite(page: Page): Promise<Page> {
  await page.goto(URL_PAINEL_DE_CONTROLE)
  const linhaPaginaInicial = page.locator('tr').filter({ hasText: 'Página Inicial' })
  await expect(linhaPaginaInicial).toBeVisible()

  // 1º botão da linha abre o Editor de Páginas (o 2º é "Configurações").
  await linhaPaginaInicial.locator('button').first().click()

  await page.getByRole('button', { name: 'Publicar', exact: true }).click()
  await expect(page.getByText('Página atualizada com sucesso!', { exact: true })).toBeVisible()

  // O botão "Acessar página" é só um ícone (sem accessible name) dentro de um
  // <a target="_blank">, único na tela — localiza pelo link, que abre o site
  // publicado em nova aba.
  const [paginaDoSite] = await Promise.all([
    page.context().waitForEvent('page'),
    page.locator('a[target="_blank"]').click(),
  ])
  await paginaDoSite.waitForLoadState()
  return paginaDoSite
}

async function aceitarCookiesSeAparecer(page: Page) {
  const aceitarCookies = page.getByText('Aceitar')
  if (await aceitarCookies.isVisible({ timeout: 5000 }).catch(() => false)) {
    await aceitarCookies.click()
  }
}

// O botão do filtro exibe o nome da unidade selecionada no momento (começa
// como "Todas as unidades"), por isso precisa do rótulo atual pra reabrir o
// dropdown. As opções são <li role="option">, sem atributo dedicado.
//
// O dropdown tem um listener de "clique fora" que às vezes fecha o menu no
// mesmo ciclo em que o clique no botão o reabriu (a opção nunca aparece e o
// clique trava esperando o timeout inteiro). Por isso o clique no botão fica
// dentro de um toPass: se a opção não aparecer rápido, tenta clicar de novo.
async function selecionarUnidade(page: Page, rotuloAtual: string, novaUnidade: string) {
  const botao = page.getByRole('button', { name: rotuloAtual })
  const opcao = page.getByRole('option', { name: novaUnidade, exact: true })

  await expect(async () => {
    await botao.click()
    await expect(opcao).toBeVisible({ timeout: 2000 })
  }).toPass({ timeout: 15000 })

  await opcao.click()
}

test.describe('Filtro de Unidades no Site', () => {
  test('Filtra os cards por unidade e mantém os registros sem unidade em qualquer filtro', async ({ page }) => {
    const paginaDoSite = await publicarEAcessarSite(page)
    await aceitarCookiesSeAparecer(paginaDoSite)

    const cards = paginaDoSite.locator('[data-testid="dynamic-card"]')
    // A tag de unidade é o 1º texto do card, então o regex ancorado no início
    // separa cards com unidade dos sem unidade sem depender do nome do
    // produto (que pode mudar).
    const cardsComTagDeUnidade = cards.filter({ hasText: /^Unidade BMW/ })

    // Todas as unidades: os 3 registros cadastrados aparecem.
    await expect(cards).toHaveCount(3)

    // Unidade BMW Natal: só o registro da unidade + o registro sem unidade.
    await selecionarUnidade(paginaDoSite, 'Todas as unidades', 'Unidade BMW Natal')
    await expect(cards).toHaveCount(2)
    await expect(cards.filter({ hasText: 'Unidade BMW Natal' })).toHaveCount(1)
    await expect(cards.filter({ hasText: 'Unidade BMW João Pessoa' })).toHaveCount(0)
    await expect(cardsComTagDeUnidade).toHaveCount(1)

    // Unidade BMW João Pessoa: só o registro da unidade + o registro sem unidade.
    await selecionarUnidade(paginaDoSite, 'Unidade BMW Natal', 'Unidade BMW João Pessoa')
    await expect(cards).toHaveCount(2)
    await expect(cards.filter({ hasText: 'Unidade BMW João Pessoa' })).toHaveCount(1)
    await expect(cards.filter({ hasText: 'Unidade BMW Natal' })).toHaveCount(0)
    await expect(cardsComTagDeUnidade).toHaveCount(1)

    // Volta para "Todas as unidades": os 3 registros voltam a aparecer.
    await selecionarUnidade(paginaDoSite, 'Unidade BMW João Pessoa', 'Todas as unidades')
    await expect(cards).toHaveCount(3)
    await expect(cardsComTagDeUnidade).toHaveCount(2)
  })
})

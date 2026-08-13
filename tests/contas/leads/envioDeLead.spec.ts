import { test, expect, Page } from '@playwright/test'
import { faker } from '@faker-js/faker/locale/pt_BR'
import { acessarContaTeste, abrirDetalhesDoLead, lerCampoDoLead } from '../../../support/helpers'

const URL_SITE = 'https://b7a516a4-2d05-4986-9b4f-2eb64ac99a33.preview-v2.autodromo.com.br/'

async function aceitarCookiesSeAparecer(page: Page) {
  const aceitarCookies = page.getByText('Aceitar')
  if (await aceitarCookies.isVisible({ timeout: 5000 }).catch(() => false)) {
    await aceitarCookies.click()
  }
}

// Confere o lead tanto na listagem quanto no payload que a UI de fato exibe:
// abre o painel de detalhes e garante que Equipe e Unidade aparecem
// preenchidas ali — não basta o payload da request ter ido certo, a tela
// precisa mostrar o dado pro time comercial usar.
async function conferirLeadNaListagem(page: Page, nome: string) {
  await acessarContaTeste(page)
  await page.getByRole('button', { name: 'Leads' }).click()
  await page.locator('[data-cy="Listagem-sidebar-button"]').click()
  await expect(page.getByText(nome)).toBeVisible()

  await abrirDetalhesDoLead(page, nome)

  const equipe = await lerCampoDoLead(page, 'Equipe')
  const unidade = await lerCampoDoLead(page, 'Unidade')
  expect(equipe, 'campo "Equipe" vazio no painel de detalhes do lead').not.toBe('')
  expect(unidade, 'campo "Unidade" vazio no painel de detalhes do lead').not.toBe('')
}

test.describe('Envio de Lead - Site', () => {
  // A página tem 2 formulários de conversão distintos (Formulário 2.0 e
  // Formulário personalizável). Identifica cada um por um texto que só existe
  // dentro dele — o botão "Enviar" dos dois compartilha a MESMA classe do
  // styled-components (mesmo componente Button reaproveitado), então um
  // seletor por classe/posição casaria com os dois.
  test('Formulário 2.0: envia lead com equipe e unidade no payload', async ({ page }) => {
    const nome = `Teste Automação 2.0 ${faker.string.alphanumeric(6)}`
    const email = faker.internet.email().toLowerCase()
    const telefone = faker.helpers.replaceSymbols('(11) 9####-####')

    await page.goto(URL_SITE)
    await aceitarCookiesSeAparecer(page)

    const form = page.locator('form').filter({ hasText: 'Estou interessado' })
    await form.locator('[name="name"]').fill(nome)
    await form.locator('[name="email"]').fill(email)
    await form.locator('[name="phone"]').fill(telefone)
    await form.locator('input[name="contactPreference[]"]').first().check()
    await form.locator('input[name="marketingConsent[]"]').check()

    const respostaLead = page.waitForResponse((resp) => resp.url().includes('crmv3.autodromo.com.br/conversions'))
    await form.locator('button[type="submit"]').click()

    const resposta = await respostaLead
    expect(resposta.status()).toBeGreaterThanOrEqual(200)
    expect(resposta.status()).toBeLessThanOrEqual(202)

    // Equipe e unidade precisam ir no payload do lead pro roteamento/CRM
    // saber de onde ele veio — sem isso o lead cai sem dono.
    const payload = JSON.parse(resposta.request().postData() || '{}')
    expect(payload.teamId, 'teamId ausente no payload').toBeTruthy()
    expect(payload.unit, 'unit (unidade) ausente no payload').toBeTruthy()
    expect(payload.name).toBe(nome)
    expect(payload.email).toBe(email)
    expect(payload.phone).toBe(telefone)

    // Mensagem de sucesso do Formulário 2.0 (diferente da do personalizável).
    await expect(page.getByText('Obrigado!')).toBeVisible()

    await conferirLeadNaListagem(page, nome)
  })

  test('Formulário personalizável: envia lead com equipe e unidade no payload', async ({ page }) => {
    const nome = `Teste Automação Personalizável ${faker.string.alphanumeric(6)}`
    const email = faker.internet.email().toLowerCase()
    const telefone = faker.helpers.replaceSymbols('(11) 9####-####')

    await page.goto(URL_SITE)
    await aceitarCookiesSeAparecer(page)

    const form = page.locator('form').filter({ hasText: 'Preferência de contato' })
    await form.locator('[name="name"]').fill(nome)
    await form.locator('[name="email"]').fill(email)
    await form.locator('[name="phone"]').fill(telefone)
    await form.locator('input[name="whatsapping"]').check()
    await form.locator('input[name="dataPermissions"]').check()

    // Esse formulário dispara uma request extra para uma URL malformada antes
    // da real (bug conhecido, separado do que este teste verifica) — o filtro
    // pelo domínio do crm-api ignora essa request e espera só a que importa.
    const respostaLead = page.waitForResponse((resp) => resp.url().includes('crmv3.autodromo.com.br/conversions'))
    await form.locator('button[type="submit"]').click()

    const resposta = await respostaLead
    expect(resposta.status()).toBeGreaterThanOrEqual(200)
    expect(resposta.status()).toBeLessThanOrEqual(202)

    const payload = JSON.parse(resposta.request().postData() || '{}')
    expect(payload.teamId, 'teamId ausente no payload').toBeTruthy()
    expect(payload.unit, 'unit (unidade) ausente no payload').toBeTruthy()
    expect(payload.name).toBe(nome)
    expect(payload.email).toBe(email)
    expect(payload.phone).toBe(telefone)

    // Mensagem de sucesso do formulário personalizável (diferente da do 2.0).
    await expect(page.getByText('Mensagem enviada com sucesso!')).toBeVisible()

    await conferirLeadNaListagem(page, nome)
  })
})

import { test, expect } from '@playwright/test'
import { acessarPainelDoSite, abrirPrimeiraEntrada, arrastarLinhaDaTabela } from '../../../support/helpers'

const NOME_COLECAO = 'Modelo'
const NOME_RELACAO = /Vers/i

test.describe('Conteúdos - Ordenação de Versão dentro de um Site', () => {
  test.beforeEach(async ({ page }) => {
    await acessarPainelDoSite(page)
    await page.locator('[data-cy="Conteúdos-sidebar-button"]').click()
    await page.locator(`span[title="${NOME_COLECAO}"]`).click()

    // O acesso à listagem de Versão é indireto: entra num Modelo específico e
    // só então na aba da relação hierárquica (Versão é filha de Modelo).
    const linhasModelo = page.locator('table tbody tr')
    await expect(linhasModelo.first()).toBeVisible()
    await abrirPrimeiraEntrada(page)
    await page.getByRole('tab', { name: NOME_RELACAO }).click()
  })

  test('Reordena as versões dentro do site e salva com sucesso', async ({ page }) => {
    const linhas = page.locator('table tbody tr')
    await expect(linhas.first()).toBeVisible()

    const totalLinhas = await linhas.count()
    test.skip(
      totalLinhas < 2,
      'O Modelo aberto precisa ter ao menos 2 Versões cadastradas para validar a reordenação',
    )

    const primeiraLinhaAntes = (await linhas.nth(0).innerText()).split('\n')[0]
    const segundaLinhaAntes = (await linhas.nth(1).innerText()).split('\n')[0]

    await page.getByRole('button', { name: 'Ordenar apresentação' }).click()
    await expect(page.getByText('Modo de ordenação ativo.')).toBeVisible()
    // Ver nota em ordenacaoModeloNoSite.spec.ts: espera o ícone de grip, não só
    // o texto do alerta, porque o clique também reseta a paginação (refetch).
    await linhas.first().locator('svg.lucide-grip-vertical').waitFor()

    await arrastarLinhaDaTabela(page, 0, 1)

    const salvarButton = page.getByRole('button', { name: 'Salvar mudanças' })
    await expect(salvarButton).toBeEnabled()

    const respostaReorder = page.waitForResponse(
      (resp) => resp.url().includes('/content-entries/reorder') && resp.request().method() === 'PATCH',
    )
    await salvarButton.click()

    // Mesma regressão do bug de site_order, um nível mais profundo: Versão é
    // um content type "general" filho de Modelo, e a ordenação por site
    // também depende do campo site_order estar provisionado para ELE.
    const resposta = await respostaReorder
    expect(resposta.status()).toBe(200)
    await expect(page.getByText('Ordenação salva com sucesso!')).toBeVisible()

    // Verificação imediata (estado otimista da UI, logo após salvar).
    const linhasDepois = page.locator('table tbody tr')
    await expect(linhasDepois.nth(0)).toContainText(segundaLinhaAntes)
    await expect(linhasDepois.nth(1)).toContainText(primeiraLinhaAntes)

    // Verificação real: recarrega a página (busca do servidor de novo) e
    // confirma que a troca persistiu — não basta o 200 e o toast, o estado
    // otimista da UI pode divergir do que foi de fato salvo no banco.
    await page.reload()
    const linhasRecarregadas = page.locator('table tbody tr')
    await expect(linhasRecarregadas.first()).toBeVisible()
    await expect(linhasRecarregadas.nth(0)).toContainText(segundaLinhaAntes)
    await expect(linhasRecarregadas.nth(1)).toContainText(primeiraLinhaAntes)

    // Desfaz a troca para não deixar o site de teste com a ordem alterada.
    await page.getByRole('button', { name: 'Ordenar apresentação' }).click()
    await linhasRecarregadas.first().locator('svg.lucide-grip-vertical').waitFor()
    await arrastarLinhaDaTabela(page, 0, 1)

    const respostaRestauracao = page.waitForResponse(
      (resp) => resp.url().includes('/content-entries/reorder') && resp.request().method() === 'PATCH',
    )
    await page.getByRole('button', { name: 'Salvar mudanças' }).click()

    expect((await respostaRestauracao).status()).toBe(200)
    await expect(page.getByText('Ordenação salva com sucesso!')).toBeVisible()

    const linhasFinal = page.locator('table tbody tr')
    await expect(linhasFinal.nth(0)).toContainText(primeiraLinhaAntes)
    await expect(linhasFinal.nth(1)).toContainText(segundaLinhaAntes)

    // Verificação real da restauração também — mesmo motivo de cima.
    await page.reload()
    const linhasFinalRecarregadas = page.locator('table tbody tr')
    await expect(linhasFinalRecarregadas.first()).toBeVisible()
    await expect(linhasFinalRecarregadas.nth(0)).toContainText(primeiraLinhaAntes)
    await expect(linhasFinalRecarregadas.nth(1)).toContainText(segundaLinhaAntes)
  })
})

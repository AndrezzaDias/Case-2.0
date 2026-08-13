import { test, expect } from '@playwright/test'
import { acessarPainelDoSite, arrastarLinhaDaTabela } from '../../../support/helpers'

const NOME_COLECAO = 'Modelo'

test.describe('Conteúdos - Ordenação de Modelo dentro de um Site', () => {
  test.beforeEach(async ({ page }) => {
    await acessarPainelDoSite(page)
    await page.locator('[data-cy="Conteúdos-sidebar-button"]').click()
    await page.locator(`span[title="${NOME_COLECAO}"]`).click()
  })

  test('Reordena os itens de Modelo dentro do site e salva com sucesso', async ({ page }) => {
    const linhas = page.locator('table tbody tr')
    await expect(linhas.first()).toBeVisible()

    const totalLinhas = await linhas.count()
    test.skip(
      totalLinhas < 2,
      `A coleção "${NOME_COLECAO}" precisa de ao menos 2 itens no site de teste para validar a reordenação`,
    )

    const primeiraLinhaAntes = (await linhas.nth(0).innerText()).split('\n')[0]
    const segundaLinhaAntes = (await linhas.nth(1).innerText()).split('\n')[0]

    await page.getByRole('button', { name: 'Ordenar apresentação' }).click()
    await expect(page.getByText('Modo de ordenação ativo.')).toBeVisible()

    // O clique também reseta a paginação (refetch), então o Alert pode ficar
    // visível um instante antes da tabela re-renderizar com a coluna de drag
    // handle. Espera o ícone de grip como sinal de que a coluna já trocou —
    // sem isso o foco/teclado do drag pode cair na coluna antiga (checkbox).
    await linhas.first().locator('svg.lucide-grip-vertical').waitFor()

    await arrastarLinhaDaTabela(page, 0, 1)

    const salvarButton = page.getByRole('button', { name: 'Salvar mudanças' })
    await expect(salvarButton).toBeEnabled()

    const respostaReorder = page.waitForResponse(
      (resp) => resp.url().includes('/content-entries/reorder') && resp.request().method() === 'PATCH',
    )
    await salvarButton.click()

    // Regressão do bug: Modelo é um content type "general" e a ordenação POR
    // SITE grava a posição num ContentField site_order (não na coluna nativa
    // da entry). Content types criados antes desse mecanismo não tinham esse
    // campo provisionado e o reorder retornava 409 em vez de 200.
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

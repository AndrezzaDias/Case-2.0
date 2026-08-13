import { test, expect, Page } from '@playwright/test'
import { login } from '../../support/helpers'

// Serial + beforeAll: um único navegador/página pra todo o describe. Entre
// testes não relançamos o browser — só limpamos sessão e recarregamos a
// mesma página, que (sem token) volta pro /#/login por conta do RequireAuth.
test.describe.serial('login', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true })
    await page.goto('/#/login')
  })

  test.afterAll(async () => {
    await page.close()
  })

  test.beforeEach(async () => {
    await page.evaluate(() => {
      localStorage.clear()
      sessionStorage.clear()
    })
    await page.context().clearCookies()
    await page.reload()
    await expect(page).toHaveURL(/login/)
  })

  test('Logando com sucesso', async () => {
    await login(page)
  })

  test('Login com senha incorreta', async () => {
    await page.locator('[data-cy="email-input"]').fill(process.env.EMAIL!)
    await page.locator('[data-cy="password-input"]').fill('senha-errada')
    await page.locator('[data-cy="enter-button"]').click()
  })

  test('Login com campos vazios', async () => {
    await page.locator('[data-cy="enter-button"]').click()
  })
})

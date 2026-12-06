import { test, expect, type Page } from '@playwright/test'

// Reto diario (Fase 5 · Bloque 7). Todo ocurre en el navegador: la fecha se fija con el reloj de Playwright.
// La verificación en modo avión (service worker) se hace contra el build de producción: ver MOBILE_PLAN.md.

async function play(page: Page, picks: string[]) {
  await page.getByTestId('start').click()
  for (const p of picks) {
    await expect(page.getByTestId('scenario')).toBeVisible()
    await page.getByTestId(`opt-${p}`).click()
    await page.getByTestId('next').click()
  }
  await expect(page.getByTestId('score')).toBeVisible()
}

test.describe('Reto diario', () => {
  test('se completa, persiste y la racha es amable', async ({ page }) => {
    await page.clock.setFixedTime(new Date(2026, 11, 5, 10, 0))
    await page.goto('/reto')
    await expect(page.getByTestId('maicita-says')).toBeVisible()
    await expect(page.getByTestId('streak')).toContainText('primera racha')

    await play(page, ['a', 'b', 'c'])
    await expect(page.getByTestId('new-achievements')).toContainText('Aprendiz del Día')
    await expect(page.getByTestId('streak')).toContainText('1 día seguido')

    // Recargar el mismo día no vuelve a preguntar
    await page.reload()
    await expect(page.getByTestId('score')).toBeVisible()
    await expect(page.getByTestId('start')).toHaveCount(0)

    // Día siguiente: racha 2
    await page.clock.setFixedTime(new Date(2026, 11, 6, 9, 0))
    await page.reload()
    await play(page, ['a', 'a', 'a'])
    await expect(page.getByTestId('streak')).toContainText('2 días seguidos')

    // Salta varios días: mensaje positivo, mejor racha conservada, contador reiniciado
    await page.clock.setFixedTime(new Date(2026, 11, 9, 9, 0))
    await page.reload()
    const lapsed = (await page.getByTestId('streak').textContent())!
    expect(lapsed).toContain('Tu mejor: 2 días')
    expect(lapsed.toLowerCase()).not.toMatch(/perdi|fall|culpa|olvid|faltaste/)
    await play(page, ['a', 'a', 'a'])
    await expect(page.getByTestId('streak')).toContainText('1 día seguido')
    await expect(page.getByTestId('streak')).toContainText('Tu mejor: 2')
  })

  test('aparece en el inicio y los logros nuevos en Mis Logros', async ({ page }) => {
    await page.goto('/')
    await page.click('body')
    await expect(page.getByRole('button', { name: /Reto del Día/ })).toBeVisible({ timeout: 5000 })
    await page.goto('/achievements')
    await expect(page.getByText('Semilla de Constancia')).toBeVisible()
  })
})

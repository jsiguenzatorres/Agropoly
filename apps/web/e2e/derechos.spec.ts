import { expect, test } from '@playwright/test'

test('el menú muestra los derechos del BFA y abre el aviso completo', async ({ page }) => {
  await page.goto('/')
  await page.getByText('click para saltar').click()
  await expect(page.getByText('© 2026 Banco de Fomento Agropecuario (BFA). Todos los derechos reservados.')).toBeVisible()
  await page.getByRole('button', { name: 'Derechos y marcas' }).click()

  const dialog = page.getByRole('dialog', { name: 'Derechos y marcas' })
  await expect(dialog.getByText(/son marcas del Banco de Fomento Agropecuario/)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('la hoja del facilitador lleva los derechos', async ({ page }) => {
  await page.goto('/facilitador')
  await expect(page.getByText(/Todos los derechos reservados/)).toBeVisible()
})

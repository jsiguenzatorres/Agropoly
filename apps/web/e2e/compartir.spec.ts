import { expect, test } from '@playwright/test'

test('el menú permite compartir el juego con la dirección de red', async ({ page }) => {
  await page.route('**/api/network', route => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { addresses: ['192.168.1.50'], name: 'PC-PRUEBA' },
  }))
  await page.goto('/')
  await page.getByText('click para saltar').click()
  await page.getByRole('button', { name: /Compartir el juego/ }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('share-url')).toHaveValue('http://192.168.1.50:5173')
  // En una red interna WhatsApp no sirve
  await expect(dialog.getByRole('link', { name: /WhatsApp/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'http://PC-PRUEBA:5173' }).click()
  await expect(dialog.getByTestId('share-url')).toHaveValue('http://PC-PRUEBA:5173')

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

import { expect, test } from '@playwright/test'

// Un nombre largo, para comprobar que la dirección se ve entera también en el celular
const LARGO = 'PC-DE-LA-AGENCIA-CENTRAL-DE-SAN-SALVADOR'

test('el menú permite compartir el juego con la dirección de red', async ({ page }) => {
  await page.route('**/api/network', route => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { addresses: ['192.168.1.50'], name: LARGO },
  }))
  await page.goto('/')
  await page.getByText('click para saltar').click()
  await page.getByRole('button', { name: /Compartir el juego/ }).click()

  const dialog = page.getByRole('dialog')
  await expect(dialog.getByTestId('share-url')).toHaveText('http://192.168.1.50:5173')
  // En una red interna WhatsApp no sirve
  await expect(dialog.getByRole('link', { name: /WhatsApp/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: `http://${LARGO}:5173` }).click()
  await expect(dialog.getByTestId('share-url')).toHaveText(`http://${LARGO}:5173`)
  expect(await dialog.getByTestId('share-url').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

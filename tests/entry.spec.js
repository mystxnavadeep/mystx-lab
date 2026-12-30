import { test, expect } from '@playwright/test'

async function fitsScreen(page) {
  const size = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  expect(size[0]).toBe(size[1])
}

test('desktop entry, door, mode previews and free walking', async ({ page }) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Enter Physics Lab' })).toBeDisabled()
  await page.getByRole('button', { name: 'Controls' }).click()
  await page.getByText('Got it').click()
  await page.getByText('Enter Chemistry Lab').click()
  await expect(page.locator('.prompt')).toBeVisible()
  await page.mouse.move(850, 400)
  await page.mouse.down()
  await page.mouse.move(430, 400, { steps: 5 })
  await page.mouse.up()
  await expect(page.locator('.objective')).toBeVisible()
  await page.getByLabel('Reset to corridor').click()
  await expect(page.locator('.prompt')).toBeVisible()
  await page.keyboard.press('e')
  await expect(page.locator('.hub')).toBeVisible({ timeout: 30000 })
  await page.locator('.Learn').click()
  await expect(page.locator('.lesson-intro h1')).toContainText('molarity')
  await page.getByRole('button', { name: 'Hub', exact: true }).click()
  await page.locator('.Make').click()
  await expect(page.getByText('Coming in Phase 3')).toBeVisible()
  await page.getByText('Explore Lab', { exact: true }).click()
  await page.keyboard.down('s')
  await expect(page.locator('.location')).toHaveText('College Corridor')
  await page.keyboard.up('s')
  await page.keyboard.down('w')
  await expect(page.locator('.location')).toHaveText('Chemistry Lab')
  await page.keyboard.up('w')
  await page.keyboard.press('m')
  await expect(page.locator('.hub')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByLabel('Reset to corridor').click()
  await expect(page.locator('.prompt')).toBeVisible()
  await page.getByLabel('MystX Lab home').click()
  await expect(page.locator('.landing')).toBeVisible()
  expect(errors).toEqual([])
})

test('touch joystick, drag, Modes after a swipe and rotation at 390px', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  })
  await page.goto('http://127.0.0.1:4173/')
  await fitsScreen(page)
  await page.getByText('Enter Chemistry Lab').tap()
  await expect(page.locator('.prompt')).toBeVisible()
  await fitsScreen(page)
  const session = await page.context().newCDPSession(page)
  const touch = (type, x, y) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ id: 1, x, y }],
    })
  const stick = await page.locator('.joystick').boundingBox()
  const x = stick.x + stick.width / 2
  const y = stick.y + stick.height / 2
  await touch('touchStart', x, y)
  await touch('touchMove', x, y + 36)
  await expect(page.locator('.objective')).toBeVisible()
  await touch('touchEnd')
  await page.getByLabel('Reset to corridor').tap()
  await page.locator('.prompt').tap()
  await expect(page.locator('.hub')).toBeVisible({ timeout: 30000 })
  await fitsScreen(page)
  await page.locator('.explore').tap()
  await touch('touchStart', 340, 450)
  await touch('touchMove', 260, 455)
  await touch('touchMove', 150, 465)
  await touch('touchEnd')
  await page.locator('.modes').tap()
  await expect(page.locator('.hub')).toBeVisible()
  await page.setViewportSize({ width: 844, height: 390 })
  await fitsScreen(page)
  await expect(page.locator('.explore')).toBeInViewport()
  await page.locator('.explore').tap()
  await expect(page.locator('.joystick')).toBeVisible()
  await page.close()
})

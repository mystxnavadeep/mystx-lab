import { test, expect } from '@playwright/test'

const button = (page, name) => page.getByRole('button', { name, exact: true })
const next = (page) => page.locator('.action-row .primary')
async function enter(page) {
  await page.goto('/')
  await page.locator('.chemistry button').click()
  await page.locator('.prompt').click()
  await expect(page.locator('.Learn')).toBeVisible({ timeout: 30000 })
  // Set a known unknown (0.0200 M) and keep the starting reading at zero.
  // Only elapsed chemistry time is accelerated. Animation frames use the browser clock.
  await page.evaluate(() => {
    Math.random = () => 0.5
    window.testTime = 5000
    performance.now = () => window.testTime
  })
  await page.locator('.Learn').click()
  const intro = page.locator('.lesson-intro')
  await expect(intro).toBeVisible()
  expect((await intro.boundingBox()).height).toBeCloseTo(
    (await page.locator('.game').boundingBox()).height,
    0,
  )
  const stages = ['Experiment', 'Aim', 'Materials', 'Procedure']
  for (const [i, name] of stages.entries()) {
    await expect(page.locator('.lesson-intro [aria-current=step]')).toContainText(name)
    await expect(page.locator('.bench-view')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
      page.viewportSize().width,
    )
    if (i === 0) await expect(page.locator('.lesson-intro h1')).toContainText('molarity')
    if (i === 2) {
      for (const quantity of ['20.00 mL', '10 mL', '50 mL'])
        await expect(page.locator('.brief-grid')).toContainText(quantity)
      await button(page, 'Back').click()
      await expect(page.locator('.brief-kicker')).toHaveText('Aim of the experiment')
      await button(page, 'Materials').click()
    }
    if (i === 3) await expect(page.locator('.brief-method li')).toHaveCount(6)
    await button(page, stages[i + 1] || 'Start practical').click()
  }
  await expect(page.locator('.guide')).toContainText('Step 1 of 13')
}
async function advance(page, ms) {
  await page.evaluate((ms) => {
    window.testTime += ms
  }, ms)
}
async function fits(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width)
  const box = await page.locator('.bench-view').boundingBox()
  const guide = await page.locator('.guide').boundingBox()
  const tap = await page.locator('.tap-panel').boundingBox()
  const game = await page.locator('.game').boundingBox()
  expect(guide.y).toBeGreaterThanOrEqual(game.y)
  expect(box.x).toBe(0)
  expect(box.width).toBe(page.viewportSize().width)
  expect(Math.abs(tap.y + tap.height - page.viewportSize().height)).toBeLessThan(1)
  expect(box.y).toBeGreaterThanOrEqual(guide.y + guide.height - 1)
  expect(box.y + box.height).toBeLessThanOrEqual(tap.y)
  expect(box.height).toBeGreaterThan(300)
  expect(tap.y + tap.height).toBeLessThanOrEqual(page.viewportSize().height + 1)
}
async function read(page, value, touch = false) {
  await page.locator('.read-form input').fill(value)
  if (touch) await button(page, 'Record').tap()
  else await button(page, 'Record').click()
}

test('desktop LEARN catches mistakes, recovers, pauses for help and logs each drop', async ({ page }) => {
  test.setTimeout(145000)
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (err) => errors.push(err.message))
  await enter(page)
  await button(page, 'Skip').click()
  await expect(page.locator('.guide p')).toContainText('Skipped burette rinse')
  await expect(page.locator('.mentor')).toContainText('Step 2 of 13')
  await next(page).click()
  await button(page, 'Next · Flask').click()
  await button(page, 'Why?').click()
  await expect(page.locator('.explanation')).toContainText('extra, unmeasured moles')
  await button(page, 'Back to bench').click()
  await expect(page.locator('.learn-dialog')).toHaveCount(0)
  await next(page).click()
  await button(page, 'Next · Fill burette').click()
  await next(page).click()
  await button(page, 'Read now').click()
  await expect(page.locator('.guide p')).toContainText('drop from the funnel')
  await next(page).click()
  await expect(page.locator('.eye-label')).toBeVisible()
  await read(page, '1.5')
  await expect(page.locator('.guide p')).toContainText('0.00 mL')
  await read(page, '0.00')
  await next(page).click()
  await next(page).click()
  await button(page, 'Open').click()
  await expect(page.locator('.guide p')).toContainText('Cold oxalic acid')
  await next(page).click()
  await advance(page, 4100)
  await expect(page.locator('.guide')).toContainText('Step 10 of 13')
  await button(page, 'Swirl').click()
  await button(page, 'Open').click()
  await advance(page, 1000)
  await button(page, 'Observations').click()
  await advance(page, 20000)
  await button(page, 'Back to bench').click()
  await expect(page.locator('.learn-dialog')).toHaveCount(0)
  await expect(page.locator('.measurements')).toContainText('0.60 mL')
  await advance(page, 90000)
  await expect(page.locator('.guide p')).toContainText('Dark pink')
  await button(page, 'Redo trial').click()
  await expect(page.locator('.guide')).toContainText('Step 1 of 13')
  const log = await page.evaluate(() => JSON.parse(sessionStorage.getItem('mystx.learn.latest')))
  expect(log.filter((e) => e.action === 'drop')).toHaveLength(402)
  expect(log.filter((e) => e.action === 'mistake').map((e) => e.code)).toEqual([
    'rinse-0',
    'funnel',
    'reading',
    'cold',
    'excess',
  ])
  await button(page, 'Hub').click()
  await expect(page.locator('.Make')).toBeVisible()
  expect(errors).toEqual([])
})

test.describe('phone LEARN', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('touch controls, doubts, concordant trials, calculation, log and new unknown', async ({
    page,
  }) => {
    test.setTimeout(305000)
    const errors = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (err) => errors.push(err.message))
    await enter(page)
    await fits(page)
    await button(page, 'Ask a doubt').tap()
    for (const [i, fragment] of ['too slowly', 'own indicator', 'unmeasured', '0.10 mL'].entries()) {
      await page.locator('.doubt').nth(i).tap()
      await expect(page.locator('.explanation')).toContainText(fragment)
    }
    await button(page, 'Back to bench').tap()
    await expect(page.locator('.learn-dialog')).toHaveCount(0)
    const client = await page.context().newCDPSession(page)
    const touch = (type, x, y) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined ? [] : [{ id: 1, x, y }],
      })
    const stick = await page.locator('.joystick').boundingBox()
    await touch('touchStart', stick.x + stick.width / 2, stick.y + stick.height / 2)
    await touch('touchMove', stick.x + stick.width, stick.y + stick.height / 2)
    await touch('touchEnd')
    await touch('touchStart', 320, 420)
    await touch('touchMove', 240, 430)
    await touch('touchEnd')
    await button(page, 'Recenter').tap()
    await button(page, 'Zoom: Burette').tap()
    await expect(page.locator('.eye-label')).toContainText('Empty')
    await button(page, 'Zoom: Flask').tap()
    await expect(page.locator('.eye-label')).toHaveCount(0)
    await button(page, 'Zoom: Bench').tap()
    for (let trial = 1; trial <= 2; trial++) {
      if (trial === 2) {
        // The student can also skip a rinse that has already started.
        await next(page).tap()
        await button(page, 'Skip').tap()
        await expect(page.locator('.mentor')).toContainText('Step 2 of 13')
      }
      for (let i = trial === 2 ? 1 : 0; i < 5; i++) {
        if (i < 3)
          await expect(page.locator('.rinse-caption')).toContainText(
            ['KMnO₄', 'oxalic acid', 'distilled water'][i],
          )
        await next(page).tap()
        if (i < 3) {
          const proceed = button(page, ['Next · Pipette', 'Next · Flask', 'Next · Fill burette'][i])
          await expect(proceed).toBeVisible({ timeout: 30000 })
          await expect(page.locator('.mentor')).toContainText('Step ' + (i + 1) + ' of 13')
          if (i === 0) {
            await button(page, 'Replay').tap()
            await expect(page.locator('.rinse-caption')).toContainText('Rinse 1 / 3')
            await expect(proceed).toBeVisible({ timeout: 30000 })
          }
          await proceed.tap()
        }
      }
      await expect(page.locator('.optic strong')).toHaveText('0.00 mL')
      await expect(page.locator('.read-form input')).toHaveValue('')
      await expect(page.locator('.read-form')).toBeVisible()
      await fits(page)
      await read(page, '0.00', true)
      for (let i = 0; i < 3; i++) await next(page).tap()
      await advance(page, 4100)
      await expect(page.locator('.guide')).toContainText('Step 10 of 13')
      await button(page, 'Swirl').tap()
      await button(page, 'Open').tap()
      await advance(page, 35000)
      await button(page, 'Slow').tap()
      await advance(page, 33000)
      await button(page, 'Close').tap()
      await expect(page.locator('.measurements')).toContainText('19.95 mL')
      await button(page, 'Zoom: Burette').tap()
      await expect(page.locator('.optic strong')).toHaveText('19.95 mL')
      await button(page, 'Zoom: Flask').tap()
      await expect(page.locator('.optic')).toBeHidden()
      await button(page, 'Drop').tap()
      await expect(button(page, 'Drop')).toBeDisabled()
      await expect(page.locator('.measurements')).toContainText('20.00 mL')
      await advance(page, 29000)
      await expect(page.locator('.hold')).toContainText('/ 30 s')
      await expect(page.locator('.liquid-state')).toContainText('Pale pink')
      await fits(page)
      await expect(button(page, 'Zoom: Bench')).toBeVisible()
      await advance(page, 7000)
      await expect(button(page, 'Zoom: Flask')).toBeVisible()
      await expect(page.locator('.guide')).toContainText('Step 13 of 13')
      await read(page, '20.00', true)
      await expect(page.locator('.review tbody tr')).toHaveCount(trial)
      if (trial === 1) await button(page, 'Start trial 2').tap()
    }
    await expect(page.locator('.review')).toContainText('20.000 mL')
    await page.locator('#answer').fill('0.0200')
    await button(page, 'Check answer').tap()
    await expect(page.locator('.review')).toContainText('Correct calculation')
    await expect(page.locator('.review')).toContainText('100.00%')
    await expect(page.locator('.review')).toContainText('0.0004000 mol')
    expect(await page.locator('.review-sheet').evaluate((el) => el.scrollWidth === el.clientWidth)).toBe(
      true,
    )
    const log = await page.evaluate(() => JSON.parse(sessionStorage.getItem('mystx.learn.latest')))
    expect(log.some((e) => e.action === 'look')).toBe(true)
    expect(log.some((e) => e.action === 'joystick')).toBe(true)
    expect(log.filter((e) => e.action === 'pink-confirmed')).toHaveLength(2)
    const download = page.waitForEvent('download')
    await button(page, 'Download action log').tap()
    expect((await download).suggestedFilename()).toMatch(/mystx-.+\.json/)
    await button(page, 'New unknown').tap()
    await expect(page.locator('.guide')).toContainText('Step 1 of 13')
    await expect
      .poll(() => page.evaluate(() => JSON.parse(sessionStorage.getItem('mystx.learn.latest'))[0].runId))
      .not.toBe(log[0].runId)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(button(page, 'Drop')).toBeInViewport()
    await button(page, 'Hub').tap()
    await expect(page.locator('.hub')).toBeVisible()
    expect(errors).toEqual([])
  })
})

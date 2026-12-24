import { expect, test } from '@playwright/test'

test('VidBolt cannot open tabs or redirect delta', async ({ page }) => {
  const embed = `
    <button onclick="document.body.dataset.popup = window.open('about:blank') ? 'opened' : 'blocked'">Open popup</button>
    <a href="about:blank" target="_blank">Open new tab</a>
    <a href="https://example.com/unwanted-redirect" target="_top">Redirect page</a>
  `
  await page.route('https://vidsrc.io/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: 'Player' }),
  )
  await page.route('https://vidbolt.xyz/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: embed }),
  )
  await page.goto('/movie/949229')
  const movieUrl = page.url()
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await page.getByRole('button', { name: 'Try another source' }).click()
  const player = page.frameLocator('iframe[title="VidBolt player"]')
  // Chromium can discard a pointer event while the cross-origin frame settles.
  // Retry only a missed click. A successful popup must still fail the test.
  const body = player.locator('body')
  await expect
    .poll(async () => {
      if (!(await body.getAttribute('data-popup'))) {
        await player.getByRole('button', { name: 'Open popup' }).click()
      }
      return body.getAttribute('data-popup')
    })
    .toBe('blocked')
  await player.getByRole('link', { name: 'Open new tab' }).click()
  await player.getByRole('link', { name: 'Redirect page' }).click()
  await expect(page).toHaveURL(movieUrl)
  expect(page.context().pages()).toHaveLength(1)
})

test('VidSrc opens directly and keeps subtitle selection when switching players', async ({
  page,
}) => {
  await page.route('https://vidsrc.io/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: 'VidSrc' }),
  )
  await page.route('https://vidbolt.xyz/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: 'VidBolt' }),
  )
  await page.goto('/movie/949229')
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  const frame = page.getByTitle('VidSrc player')
  await expect(frame).toBeVisible()
  await expect(frame).not.toHaveAttribute('sandbox')
  await page.getByLabel('Preferred subtitles').selectOption('ta')
  await page.getByRole('button', { name: 'Try another source' }).click()
  await expect(page.getByTitle('VidBolt player')).toHaveAttribute('sandbox', /allow-scripts/)
  await page.getByRole('button', { name: 'Try another source' }).click()
  await expect(frame).toHaveAttribute('src', /ds_lang=ta/)
  await expect(frame).not.toHaveAttribute('sandbox')
})

test('Watch automatically switches a stalled player without opening two frames', async ({
  page,
}) => {
  await page.route('https://vidsrc.io/**', () => {})
  await page.route('https://vidbolt.xyz/**', (r) =>
    r.fulfill({ contentType: 'text/html', body: 'Player' }),
  )
  await page.goto('/movie/949229')
  await page.clock.install()
  await expect(page.getByText(/Watch on Vid/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await expect(page.getByTitle('VidSrc player')).toBeVisible()
  await page.clock.fastForward(13000)
  await expect(page.getByTitle('VidBolt player')).toBeVisible()
  await expect(page.locator('iframe')).toHaveCount(1)
})
test('no working player offers retry without opening a trailer', async ({ page }) => {
  await page.route('**/api/playback?*', (r) =>
    r.fulfill({ body: 'null', contentType: 'application/json' }),
  )
  await page.goto('/movie/949229')
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await expect(page.locator('.playback').getByRole('alert')).toContainText('No player')
  await expect(page.locator('iframe')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible()
})

test('Watch fills a mobile viewport and exits without replacing the player', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('https://vidsrc.io/**', (r) => r.fulfill({ body: 'Player' }))
  await page.goto('/movie/949229')
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  const frame = page.getByTitle('VidSrc player')
  await expect(page.locator('.playback:fullscreen')).toBeVisible()
  await expect(frame).toBeVisible()
  await expect.poll(() => frame.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 })
  await expect(
    page.getByText(/Playback audio is unverified|may open ad tabs|Where to watch in/),
  ).toHaveCount(0)
  await frame.evaluate((el) => el.setAttribute('data-playing', 'yes'))
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await expect(frame).toHaveAttribute('data-playing', 'yes')
  await expect(page.getByLabel('Preferred subtitles')).toBeVisible()
})

test('Watch stays inline if fullscreen is denied', async ({ page }) => {
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = async () => {
      throw new Error('Denied')
    }
  })
  await page.route('https://vidsrc.io/**', (r) => r.fulfill({ body: 'Player' }))
  await page.goto('/movie/949229')
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await expect(page.getByTitle('VidSrc player')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Exit fullscreen' })).toBeHidden()
})

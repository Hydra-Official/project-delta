import { mockCollections } from './movie-fixtures'
import { expect, test } from '@playwright/test'
test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, (r) =>
    r.fulfill({ contentType: 'text/html', body: 'Test embed' }),
  )
  await mockCollections(page)
  await page.goto('/')
  await expect(page.locator('article.anime').first()).toBeVisible()
})
test('search, details, players and persistent library', async ({ page }) => {
  await page.keyboard.press('/')
  await expect(page.getByRole('textbox')).toBeFocused()
  await page.keyboard.type('Dune')
  await page.keyboard.press('Enter')
  await expect(page.locator('article.movies')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Music', exact: true })).toHaveCount(0)
  await page.locator('article.movies .save').click()
  await page.locator('article.movies .card').click()
  await expect(page.getByRole('heading', { name: 'Dune: Part Two' })).toBeVisible()
  await expect(page.getByText('Soundtrack', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await expect(page.locator('iframe')).toHaveAttribute(
    'src',
    'https://vidsrc.io/embed/movie/693134?autoplay=1',
  )
  await page.getByLabel('Preferred subtitles').selectOption('ta')
  await expect(page.locator('iframe')).toHaveAttribute('src', /ds_lang=ta/)
  await page.getByRole('button', { name: 'Try another source' }).click()
  await expect(page.locator('iframe')).toHaveAttribute(
    'src',
    'https://vidbolt.xyz/movie/693134?mobileSheets=true',
  )
  await expect(page.getByText('Watch trailer')).toHaveCount(0)
  await page.getByText('Back to browse').click()
  await page.getByText('My Library').click()
  await page.reload()
  await expect(page.locator('article.movies b')).toHaveText(['Dune: Part Two'])
  await page.getByRole('button', { name: 'History', exact: true }).click()
  await expect(page.locator('article.movies b')).toHaveText(['Dune: Part Two'])
})
test('mobile catalog, anime links and video playback', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
  for (const kind of ['anime', 'videos']) {
    await page
      .locator('article.' + kind + ' .card')
      .first()
      .click()
    const d = page.locator('dialog')
    await expect(d.locator('a').first()).toBeVisible()
    if (kind === 'videos') {
      await d.locator('.primary').click()
      await expect(d.locator('iframe')).toHaveAttribute('src', /youtube/)
    }
    await page.keyboard.press('Escape')
  }
})
test('provider failure, regional filters, Tamil and empty state', async ({ page }) => {
  await page.route('**/api/catalog/anime*', (r) => r.abort())
  await page.getByLabel('Region').selectOption('SG')
  await expect(page.getByText(/AniList unavailable/)).toBeVisible()
  await page.getByLabel('Search entertainment').fill('லியோ')
  await page.keyboard.press('Enter')
  await expect(page.locator('article.movies b')).toHaveText(['Leo'])
  await page.getByLabel('Language').selectOption('ta')
  await page.getByRole('button', { name: 'Movies & TV', exact: true }).click()
  await expect(page.locator('article.movies b')).toHaveText(['Leo'])
  await expect(page.locator('article.videos')).toHaveCount(0)
  await page.getByLabel('Language').selectOption('en')
  await expect(page.getByText(/No matches/)).toBeVisible()
})
test('TV episode and alternate, slide change and unavailable title', async ({ page }) => {
  const initialTitle = await page.locator('.copy h1').textContent()
  await page.getByLabel('Next feature').click()
  await expect(page.locator('.copy h1')).not.toHaveText(initialTitle!)
  await page.getByLabel('Search entertainment').fill('Stranger Things')
  await page.keyboard.press('Enter')
  await page.locator('article.movies .card').filter({ hasText: 'Stranger Things' }).click()
  await page.getByLabel('Season').fill('2')
  await page.getByLabel('Episode').fill('3')
  await page.getByText('Load episode').click()
  await expect(page).toHaveURL(/episode=3/)
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await expect(page.locator('iframe')).toHaveAttribute('src', /embed\/tv\/66732\/2\/3/)
  await page.getByRole('button', { name: 'Try another source' }).click()
  await expect(page.locator('iframe')).toHaveAttribute(
    'src',
    /vidbolt.xyz\/tv\/66732\/2\/3\?mobileSheets=true/,
  )
  await page.goto('/movie/9999999999')
  await expect(page.getByRole('heading', { name: 'Title unavailable' })).toBeVisible()
})

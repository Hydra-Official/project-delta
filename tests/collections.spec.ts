import { expect, test } from '@playwright/test'
import { mockCollections } from './movie-fixtures'
import { movieSections } from '../lib/movie-sections'

test.beforeEach(async ({ page }) => {
  await page.route(/^https:\/\//, (r) =>
    r.fulfill({ contentType: 'text/html', body: 'Test embed' }),
  )
  await mockCollections(page)
})
test('all collections, desktop arrows, Tamil spotlight and full movie link', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.locator('.movieRow')).toHaveCount(16)
  for (const section of movieSections)
    await expect(
      page.getByRole('button', { name: 'View all ' + section.title, exact: true }),
    ).toBeVisible()
  await expect(page.getByRole('button', { name: /^(Archive|Audiobooks)$/ })).toHaveCount(0)
  await expect(page.getByText('Tamil spotlight')).toBeVisible()
  await expect(page.getByText('Watch Movie', { exact: true })).toHaveAttribute('href', /play=1$/)
  const row = page.getByRole('region', { name: 'Trending', exact: true })
  const track = row.locator('.movieTrack')
  await row.getByLabel('Next Trending movies').click()
  await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  const dubbed = page.getByRole('region', { name: 'Tamil Dubbed', exact: true })
  await expect(dubbed.locator('article')).toHaveCount(0)
  await expect(dubbed).toContainText('No verified Tamil-dubbed')
  await page.getByText('Watch Movie', { exact: true }).click()
  await expect(page.locator('iframe')).toHaveAttribute('src', /vidsrc.io\/embed\/movie/)
  await expect(page.getByText('View on TMDB')).toHaveCount(0)
})
test('global filters, paginated collection, reload and back navigation', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Language', { exact: true }).selectOption('ta')
  await page.getByLabel('Genre', { exact: true }).selectOption('28')
  await page.getByLabel('Release year').selectOption('2023')
  await page.getByLabel('Region', { exact: true }).selectOption('SG')
  const requested = page.waitForRequest(
    (r) =>
      r.url().includes('/api/movies/action?') && new URL(r.url()).searchParams.get('page') === '1',
  )
  await page.getByLabel('View all Action', { exact: true }).click()
  const url = new URL((await requested).url())
  expect(
    Object.fromEntries(
      ['lang', 'genre', 'year', 'region'].map((k) => [k, url.searchParams.get(k)]),
    ),
  ).toEqual({ lang: 'ta', genre: '28', year: '2023', region: 'SG' })
  await expect(page.locator('.movieRow')).toHaveCount(1)
  await expect(page.getByRole('heading', { name: 'Action', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page).toHaveURL(/page=2/)
  await expect(page.locator('.pagination')).toContainText('Page 2 of 3')
  await page.reload()
  await expect(page.getByLabel('Release year')).toHaveValue('2023')
  await expect(page.locator('.pagination')).toContainText('Page 2 of 3')
  await page.goBack()
  await expect(page.locator('.pagination')).toContainText('Page 1 of 3')
  await expect(page.getByRole('button', { name: 'Previous', exact: true })).toBeDisabled()
})
test('independent loading and retry, mobile scrolling and other categories', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  let blocked = true
  await page.route('**/api/movies/horror?*', async (route) => {
    if (blocked) {
      await route.fulfill({ status: 503, body: 'Unavailable' })
      return
    }
    await route.fulfill({
      json: { items: [], page: 1, totalPages: 0, totalResults: 0, status: 'ok' },
    })
  })
  await page.goto('/')
  const horror = page.getByRole('region', { name: 'Horror', exact: true })
  await expect(horror.getByRole('alert')).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Action', exact: true }).locator('article').first(),
  ).toBeVisible()
  blocked = false
  await horror.getByRole('button', { name: 'Retry' }).click()
  await expect(horror).toContainText('No movies match')
  const track = page.getByRole('region', { name: 'Trending movie carousel', exact: true })
  await track.evaluate((el) => (el.scrollLeft = 350))
  await expect.poll(() => track.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
  await page.getByRole('button', { name: 'Anime', exact: true }).click()
  await expect(page.locator('article.anime').first()).toBeVisible()
  await page.getByRole('button', { name: 'Videos', exact: true }).click()
  await expect(page.locator('article.videos').first()).toBeVisible()
})

test('mobile spotlight swipes, filters and reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const hero = page.getByRole('region', { name: 'Featured' })
  const title = hero.locator('h1')
  await expect(title).toBeVisible()
  const first = await title.textContent()
  await expect(hero.locator('.copy')).toHaveCSS('animation-name', 'none')
  await hero.dispatchEvent('touchstart', {
    touches: [{ identifier: 1, clientX: 300, clientY: 240 }],
  })
  await hero.dispatchEvent('touchend', {
    changedTouches: [{ identifier: 1, clientX: 60, clientY: 245 }],
  })
  await expect(title).not.toHaveText(first!)
  await hero.getByLabel('Previous feature').click()
  await expect(title).toHaveText(first!)
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  await expect(page.getByLabel('Language', { exact: true })).toBeHidden()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.getByLabel('Language', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Explore' }).click()
  await expect(hero).toHaveCount(0)
  await expect(page.locator('.movieTrack').first()).toBeVisible()
})
test('provider settings and video paging are accessible on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.getByLabel('View all Videos', { exact: true }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.locator('.pagination')).toContainText('Page 2')
  await expect(page.locator('article.videos')).toHaveCount(1)
  await page.getByRole('button', { name: 'Previous', exact: true }).click()
  await expect(page.locator('article.videos')).toHaveCount(3)
  await page.getByLabel('Settings and About delta').click()
  await page.getByRole('link', { name: 'Provider settings' }).click()
  await expect(page.locator('.providers li')).toHaveCount(12)
  for (const name of ['Watchmode', 'MovieBox', 'Castle', 'AnimeSalt', 'ReAnime', 'Ravok']) {
    await expect(page.locator('.providers li').filter({ hasText: name })).toContainText('Disabled')
  }
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})

import type { Page } from '@playwright/test'
import { films } from '../lib/films'
export async function mockCollections(page: Page) {
  await page.route('**/api/movies/*', (route) => {
    const url = new URL(route.request().url())
    const section = url.pathname.split('/').pop()
    const pageNumber = Number(url.searchParams.get('page') || 1)
    if (section === 'tamil-dubbed')
      return route.fulfill({
        json: {
          items: [],
          page: pageNumber,
          totalPages: 0,
          totalResults: 0,
          status: 'unverified',
          note: 'No verified Tamil-dubbed titles are available yet.',
        },
      })
    const movies = films.filter((x) => x.type === 'movie')
    let items = section === 'tamil' ? movies.filter((x) => x.lang === 'ta') : movies
    const language = url.searchParams.get('lang')
    if (language) items = items.filter((x) => x.lang === language)
    if (pageNumber > 1) items = items.slice().reverse()
    return route.fulfill({
      json: { items, page: pageNumber, totalPages: 3, totalResults: 60, status: 'ok' },
    })
  })
}

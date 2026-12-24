import { expect, test, type Page } from '@playwright/test'

const audio = (label: string, value: string, selected = false) => ({
  option: 'audio',
  group: 'Audio',
  label,
  value,
  selected,
})
type Row = ReturnType<typeof audio> & { disabled?: boolean }
const fallback = /^Playback audio is unverified/

async function openMovie(page: Page) {
  await page.route('https://vidbolt.xyz/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `
    <script>
      window.commands = [];
      window.position = 281;
      window.addEventListener('message', event => {
        if (event.data.type === 'mobile-option') window.commands.push(event.data);
      });
    </script>
  `,
    }),
  )
  await page.route('https://vidsrc.io/**', (route) =>
    route.fulfill({ body: '<html>VidSrc without audio metadata</html>', contentType: 'text/html' }),
  )
  await page.goto('/movie/949229')
}

async function reportTracks(page: Page, options: Row[]) {
  const embed = page.frameLocator('iframe[title="VidBolt player"]')
  await embed
    .locator('body')
    .evaluate(
      (_, options) =>
        window.parent.postMessage(
          { type: 'mobile-panel', initialGroup: 'Audio', options },
          'http://127.0.0.1:3116',
        ),
      options,
    )
  await expect(page.getByRole('dialog', { name: 'VidBolt player settings' })).toBeVisible()
  await page.getByRole('button', { name: 'Close settings' }).click()
  return embed
}
test('unknown audio stays inside each player and subtitles remain separate', async ({ page }) => {
  await openMovie(page)
  await expect(page.locator('.originalLanguage')).toHaveText('Original language Tamil (தமிழ்)')
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await expect(page.getByText(fallback)).toHaveCount(0)
  await expect(page.locator('.originalLanguage strong')).toHaveText('Tamil (தமிழ்)')
  await expect(page.getByRole('group', { name: 'Available Audio Languages' })).toHaveCount(0)
  await page.getByLabel('Preferred subtitles').selectOption('ta')
  await expect(page.locator('iframe')).toHaveAttribute('src', /ds_lang=ta/)
  await page.getByRole('button', { name: 'Try another source' }).click()
  await expect(page.getByText(fallback)).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Available Audio Languages' })).toHaveCount(0)
  await page.evaluate(() =>
    window.postMessage(
      { type: 'mobile-panel', options: [{ option: 'audio', value: 'tamil', label: 'Tamil' }] },
      location.origin,
    ),
  )
  await expect(page.getByText(fallback)).toHaveCount(0)
})
test('single confirmed language is shown without a dropdown', async ({ page }) => {
  await openMovie(page)
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await page.getByRole('button', { name: 'Try another source' }).click()
  await reportTracks(page, [audio('English', 'en', true)])
  await expect(page.getByRole('button', { name: 'English', exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Available Audio Languages' })).toHaveCount(0)
})
test('multilingual audio chooses Tamil and sends track changes to the current frame', async ({
  page,
}) => {
  await openMovie(page)
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await page.getByRole('button', { name: 'Try another source' }).click()
  const embed = await reportTracks(page, [
    audio('English', 'en', true),
    audio('Tamil', 'tam'),
    { ...audio('Hindi', 'hi'), disabled: true },
  ])
  const select = page.getByRole('group', { name: 'Available Audio Languages' })
  await expect(select.getByRole('button')).toHaveText(['Tamil (தமிழ்)', 'English'])
  await expect(select.getByRole('status')).toContainText('Tamil (தமிழ்) requested')
  await select.getByRole('button', { name: 'English' }).click()
  const result = () =>
    embed.locator('body').evaluate(() => {
      const state = window as unknown as { commands: unknown[]; position: number }
      return { commands: state.commands, position: state.position }
    })
  await expect.poll(result).toEqual({
    commands: [
      { type: 'mobile-option', option: 'audio', value: 'tam' },
      { type: 'mobile-option', option: 'audio', value: 'en' },
    ],
    position: 281,
  })
  await page.getByRole('button', { name: 'Try another source' }).click()
  await expect(select).toHaveCount(0)
  await page.getByRole('button', { name: 'Try another source' }).click()
  await expect(page.getByText(fallback)).toHaveCount(0)
  await reportTracks(page, [audio('English', 'en', true), audio('Japanese (Original)', 'ja')])
  await expect(select.getByRole('status')).toContainText('Japanese (Original) requested')
})
test('withdrawing the last audio track removes stale options', async ({ page }) => {
  await openMovie(page)
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await page.getByRole('button', { name: 'Try another source' }).click()
  const embed = await reportTracks(page, [audio('Tamil', 'ta', true)])
  await embed
    .locator('body')
    .evaluate(() =>
      window.parent.postMessage(
        { type: 'mobile-panel', initialGroup: 'Audio', options: [] },
        'http://127.0.0.1:3116',
      ),
    )
  await expect(page.getByText(fallback)).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Available Audio Languages' })).toHaveCount(0)
})
test('late Tamil audio is prioritized until the viewer makes a choice', async ({ page }) => {
  await openMovie(page)
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await page.getByRole('button', { name: 'Try another source' }).click()
  await reportTracks(page, [audio('English', 'en', true)])
  const options = [audio('English', 'en', true), audio('Tamil', 'ta')]
  await reportTracks(page, options)
  const select = page.getByRole('group', { name: 'Available Audio Languages' })
  await expect(select.getByRole('status')).toContainText('Tamil (தமிழ்) requested')
  await select.getByRole('button', { name: 'English' }).click()
  await reportTracks(page, [options[0], audio('Tamil', 'tam')])
  await expect(select.getByRole('button', { name: 'English' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})
test('quality controls use available provider values and leave audio intact', async ({ page }) => {
  await openMovie(page)
  await expect(page).toHaveTitle('delta')
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await expect(page.getByLabel('Video quality')).toHaveCount(0)
  await page.getByRole('button', { name: 'Try another source' }).click()
  const frame = await reportTracks(page, [audio('Tamil', 'ta', true)])
  const panel = async (options: object[]) => {
    await frame
      .locator('body')
      .evaluate(
        (_, options) =>
          window.parent.postMessage(
            { type: 'mobile-panel', initialGroup: 'Quality', options },
            'http://127.0.0.1:3116',
          ),
        options,
      )
    await page.getByRole('button', { name: 'Close settings' }).click()
  }
  const levels = [
    { option: 'quality', value: -1, label: 'Auto', selected: true },
    { option: 'quality', value: 0, label: '360p' },
    { option: 'quality', value: 1, label: '480p', available: false },
    { option: 'quality', value: 2, label: '720p' },
    { option: 'sourceQuality', value: 'full', label: '1080p' },
  ].map((row) => ({ ...row, group: 'Quality' }))
  await panel(levels)
  const quality = page.getByRole('combobox', { name: 'Video quality' })
  await expect(quality.locator('option')).toHaveText(['Auto', '360p', '720p', '1080p'])
  await quality.selectOption({ label: '720p' })
  await quality.selectOption({ label: '1080p' })
  await expect
    .poll(() => frame.locator('body').evaluate(() => Reflect.get(window, 'commands')))
    .toEqual([
      { type: 'mobile-option', option: 'quality', value: 2 },
      { type: 'mobile-option', option: 'sourceQuality', value: 'full' },
    ])
  await expect(page.getByRole('button', { name: /Tamil/ })).toBeVisible()
  await panel([levels[1]])
  await expect(quality).toHaveCount(0)
  await expect(page.locator('.videoQuality')).toContainText('360p')
  await page.getByRole('button', { name: 'Try another source' }).click()
  await expect(page.locator('.videoQuality')).toContainText('Check player settings')
})
test('an unavailable direct language link does not fetch an unverified player', async ({
  page,
}) => {
  let attempts = 0
  await page.route('**/api/playback?*', (r) => {
    attempts++
    return r.abort()
  })
  await page.goto('/movie/949229?play=1&audio=ta')
  await expect(page.locator('.playback [role=alert]')).toContainText(
    'requested audio is unavailable',
  )
  await expect(page.locator('iframe')).toHaveCount(0)
  expect(attempts).toBe(0)
})
test('a reused track index cannot silently change selected Tamil to English', async ({ page }) => {
  await openMovie(page)
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await page.getByRole('button', { name: 'Try another source' }).click()
  await reportTracks(page, [audio('Tamil', '0', true), audio('English', '1')])
  const buttons = page.getByRole('group', { name: 'Available Audio Languages' })
  await buttons.getByRole('button', { name: /Tamil/ }).click()
  await reportTracks(page, [audio('English', '0', true)])
  await expect(buttons.getByRole('status')).toContainText('no longer available')
  await expect(buttons.getByRole('button', { name: 'English' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
})

test('original English and Tamil subtitles never imply a playable audio track', async ({
  page,
}) => {
  await page.route('https://vidsrc.io/**', (route) =>
    route.fulfill({ contentType: 'text/html', body: 'Player' }),
  )
  await page.goto('/movie/693134')
  await expect(page.locator('.originalLanguage strong')).toHaveText('English')
  await page.getByLabel('Preferred subtitles').selectOption('ta')
  await page.getByRole('button', { name: 'Watch', exact: true }).click()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await expect(page.getByText(fallback)).toHaveCount(0)
  await expect(page.locator('.originalLanguage strong')).toHaveText('English')
  await expect(page.locator('.languageButtons')).toHaveCount(0)
})

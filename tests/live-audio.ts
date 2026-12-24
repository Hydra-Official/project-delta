// Run against a live production server. No request interception or simulated media.
import { chromium, expect } from '@playwright/test'
import { verifiedEditions } from '../lib/providers/editions'

async function run(id: string) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
    const base = process.env.DELTA_URL || 'http://127.0.0.1:8000'
    const path = 'movie/' + id
    const editions = await verifiedEditions(path)
    expect(editions.map((item) => item.code)).toEqual(['ta', 'en', 'hi', 'te', 'ml', 'kn'])
    await page.goto(base + '/?section=tamil-dubbed')
    await expect(page.locator('.audioBadges a[href^="/' + path + '"]').first()).toContainText(
      'Tamil',
      {
        timeout: 15000,
      },
    )
    if (id === '45139') await page.goto(base + '/' + path)
    else await page.locator('.audioBadges a[href^="/' + path + '"][href$="audio=ta"]').click()
    const buttons = page.getByRole('group', { name: 'Available Audio Languages' })
    await expect(buttons.getByRole('button')).toHaveText(editions.map((e) => e.label))
    const seen = new Set<string>()
    let previous = 0
    for (const [i, item] of [...editions, editions[0]].entries()) {
      if (i !== 0 || id === '45139')
        await (
          i === 0
            ? page.getByRole('button', { name: 'Watch', exact: true })
            : buttons.getByRole('button', { name: item.label, exact: true })
        ).click()
      const frame = page.getByTitle(item.label + ' movie player')
      await expect(frame).toBeVisible()
      const url = new URL((await frame.getAttribute('src'))!)
      expect(url.origin + url.pathname).toBe(item.url)
      seen.add(item.url)
      const start = Number(url.searchParams.get('start-time'))
      expect(Math.abs(previous - start)).toBeLessThan(3)
      const media = frame.contentFrame().locator('video').first()
      await media.waitFor({ state: 'attached', timeout: 20000 })
      const sample = () =>
        media.evaluate((v) => {
          const video = v as HTMLVideoElement & { webkitAudioDecodedByteCount: number }
          return {
            time: video.currentTime,
            duration: video.duration,
            bytes: video.webkitAudioDecodedByteCount,
            frames: video.getVideoPlaybackQuality().totalVideoFrames,
            active: !video.paused && !video.muted && video.volume > 0,
          }
        })
      await expect
        .poll(
          async () => {
            const v = await sample()
            return v.active && v.duration > 3500 && v.bytes > 0 && v.frames > 0 && v.time >= start
          },
          { timeout: 30000 },
        )
        .toBe(true)
      if (i === 0)
        await media.evaluate((v) => {
          ;(v as HTMLVideoElement).currentTime = 250
        })
      const first = await sample()
      await expect
        .poll(
          async () => {
            const v = await sample()
            return (
              v.active &&
              v.bytes > first.bytes &&
              v.frames > first.frames &&
              v.time > first.time + 1.5
            )
          },
          { timeout: 30000 },
        )
        .toBe(true)
      const result = await sample()
      console.log(id, item.label, { start, ...result })
      previous = result.time
    }
    expect(seen.size).toBe(editions.length)
  } finally {
    await browser.close()
  }
}
Promise.all(
  (process.argv.slice(2).length ? process.argv.slice(2) : ['45139', '158682', '264742']).map(run),
).catch((err) => {
  console.error(err)
  process.exitCode = 1
})

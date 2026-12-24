import test from 'node:test'
import assert from 'node:assert/strict'
import { watchmodeOffers } from '../lib/providers/watchmode'

test('Watchmode only displays distinct HTTPS offers for the selected country', () => {
  const row = {
    region: 'IN',
    name: 'Netflix',
    type: 'sub',
    web_url: 'https://www.netflix.com/in/title/82647423',
  }
  assert.deepEqual(
    watchmodeOffers(
      [
        row,
        row,
        { ...row, region: 'US' },
        { ...row, web_url: 'javascript:void(0)' },
        { ...row, type: 'unknown' },
        null,
      ],
      'IN',
    ),
    [{ name: 'Netflix', access: 'Subscription', url: row.web_url }],
  )
  assert.throws(() => watchmodeOffers({ error: 'Unauthorized' }, 'IN'))
})

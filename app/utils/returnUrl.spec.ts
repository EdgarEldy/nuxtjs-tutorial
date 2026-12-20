import { describe, expect, it } from 'vitest'
import { safeReturnUrl } from './returnUrl'

describe('safeReturnUrl', () => {
  it.each(['/profile', '/orders?page=2#details', '/search?q=%2F'])(
    'retains a local destination %s',
    (value) => expect(safeReturnUrl(value)).toBe(value),
  )

  it.each([
    undefined, null, [], 'https://evil.example', '//evil.example', '/\\evil.example',
    '/%2fevil.example', '/%5cevil.example', '/%252fevil.example', '/\nevil.example',
  ])('rejects an unsafe destination %j', (value) => {
    expect(safeReturnUrl(value, '/categories')).toBe('/categories')
  })
})

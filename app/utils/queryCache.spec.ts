import { hydrate } from '@tanstack/vue-query'
import { describe, expect, it } from 'vitest'
import { createQueryClient, dehydratePublic } from './queryCache'

describe('query cache isolation', () => {
  it('creates independent clients for simultaneous requests', () => {
    const first = createQueryClient()
    const second = createQueryClient()
    first.setQueryData(['customers', 'session-a'], { secret: 'private-a' })
    expect(second.getQueryData(['customers', 'session-a'])).toBeUndefined()
    expect(first).not.toBe(second)
  })

  it('dehydrates only successful queries explicitly marked public', async () => {
    const server = createQueryClient()
    await server.fetchQuery({
      queryKey: ['categories'],
      queryFn: async () => [{ id: 1, name: 'Books' }],
      meta: { public: true },
    })
    await server.fetchQuery({
      queryKey: ['customers', 'session-secret'],
      queryFn: async () => ({ name: 'Private customer' }),
    })
    const state = dehydratePublic(server)
    expect(JSON.stringify(state)).not.toContain('session-secret')
    expect(JSON.stringify(state)).not.toContain('Private customer')
    expect(state.mutations).toEqual([])
    const browser = createQueryClient()
    hydrate(browser, state)
    expect(browser.getQueryData(['categories'])).toEqual([{ id: 1, name: 'Books' }])
    expect(browser.getQueryData(['customers', 'session-secret'])).toBeUndefined()
  })
})

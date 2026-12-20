// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/vue'
import { afterEach, describe, expect, it } from 'vitest'
import EmptyState from './EmptyState.vue'

describe('EmptyState', () => {
  afterEach(cleanup)

  it('shows explanatory content for an empty collection', () => {
    render(EmptyState, {
      props: { title: 'No orders', description: 'Try another filter.' },
      global: { stubs: { VCard: { template: '<section><slot /></section>' }, VIcon: true } },
    })
    expect(screen.getByRole('heading', { name: 'No orders' })).toBeTruthy()
    expect(screen.getByText('Try another filter.')).toBeTruthy()
  })
})

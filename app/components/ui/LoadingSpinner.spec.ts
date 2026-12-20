// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/vue'
import { afterEach, describe, expect, it } from 'vitest'
import LoadingSpinner from './LoadingSpinner.vue'

describe('LoadingSpinner', () => {
  afterEach(cleanup)

  it('announces the supplied loading label', () => {
    render(LoadingSpinner, { props: { label: 'Loading orders' }, global: { stubs: ['v-progress-circular'] } })
    expect(screen.getByRole('status').textContent).toContain('Loading orders')
  })
})

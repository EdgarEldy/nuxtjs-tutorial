// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/vue'
import { afterEach, describe, expect, it } from 'vitest'
import ErrorBanner from './ErrorBanner.vue'

describe('ErrorBanner', () => {
  afterEach(cleanup)

  it('displays the safe message and emits retry', async () => {
    const view = render(ErrorBanner, {
      props: { message: 'Please try again.' },
      global: { stubs: { VAlert: { template: '<div role="alert"><slot /></div>' }, VBtn: { template: '<button><slot /></button>' } } },
    })
    expect(screen.getByRole('alert').textContent).toContain('Please try again.')
    await fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }))
    expect(view.emitted('retry')).toEqual([[]])
  })
})

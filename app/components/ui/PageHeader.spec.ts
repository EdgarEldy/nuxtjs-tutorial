// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/vue'
import { afterEach, describe, expect, it } from 'vitest'
import PageHeader from './PageHeader.vue'

describe('PageHeader', () => {
  afterEach(cleanup)

  it('renders the page heading, subtitle and action slot', () => {
    render(PageHeader, {
      props: { title: 'Products', subtitle: 'Browse the catalog' },
      slots: { actions: '<button>Add product</button>' },
    })
    expect(screen.getByRole('heading', { level: 1, name: 'Products' })).toBeTruthy()
    expect(screen.getByText('Browse the catalog')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add product' })).toBeTruthy()
  })
})

// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/vue'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { components, createVuetify } from 'vuetify/dist/vuetify.js'

describe('dashboard page', () => {
  let page: typeof import('./index.vue')['default']

  beforeAll(async () => {
    vi.stubGlobal('definePageMeta', vi.fn())
    vi.stubGlobal('useRouter', () => ({ hasRoute: () => false }))
    const component = await import('./index.vue')
    page = component.default
  })

  afterEach(cleanup)

  it('labels the figures and orders as demonstration data', () => {
    render(page, {
      global: {
        plugins: [createVuetify({ components })],
        stubs: {
          UiPageHeader: { props: ['title'], template: '<h1>{{ title }}</h1>' },
          NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        },
      },
    })
    expect(screen.getByText(/demo data:.*not live store data/i)).toBeTruthy()
    expect(screen.getByText('$84,320')).toBeTruthy()
    expect(screen.getByText('#1042')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'View all' })).toBeNull()
  })

  it('links to orders when the orders route exists', () => {
    vi.stubGlobal('useRouter', () => ({ hasRoute: (name: string) => name === 'orders' }))
    render(page, {
      global: {
        plugins: [createVuetify({ components })],
        stubs: {
          UiPageHeader: { props: ['title'], template: '<h1>{{ title }}</h1>' },
          NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' },
        },
      },
    })
    expect(screen.getByRole('link', { name: 'View all' }).getAttribute('href')).toBe('/orders')
  })
})

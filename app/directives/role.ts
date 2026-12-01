import { shallowRef, watchEffect, type Directive, type Ref, type WatchStopHandle } from 'vue'
import { useAuthStore } from '../stores/auth'

interface RoleState {
  anchor: Comment
  roles: Ref<string | string[]>
  stop: WatchStopHandle
}

const states = new WeakMap<HTMLElement, RoleState>()

/**
 * Places or removes a gated element while preserving its original DOM position.
 * @param element - The element managed by the directive.
 * @param state - The directive's per-element state.
 * @param allowed - Whether the element should be visible.
 * @returns Nothing; the saved anchor retains the insertion position.
 */
function render(element: HTMLElement, state: RoleState, allowed: boolean): void {
  if (allowed) {
    const parent = state.anchor.parentNode
    if (parent && element.parentNode !== parent) parent.insertBefore(element, state.anchor.nextSibling)
  } else {
    element.parentNode?.removeChild(element)
  }
}

/**
 * Hides a template element unless the current token has one of the requested roles.
 */
export const roleDirective: Directive<HTMLElement, string | string[]> = {
  mounted(element, binding) {
    const anchor = document.createComment('v-role')
    element.parentNode?.insertBefore(anchor, element)
    const roles = shallowRef(binding.value)
    const auth = useAuthStore()
    // A directive does not automatically rerender when store claims change.
    const state: RoleState = { anchor, roles, stop: () => {} }
    state.stop = watchEffect(() => {
      const requested = Array.isArray(roles.value) ? roles.value : [roles.value]
      render(element, state, requested.some(role => auth.hasRole(role)))
    }, { flush: 'sync' })
    states.set(element, state)
  },
  updated(element, binding) {
    const state = states.get(element)
    if (state) state.roles.value = binding.value
  },
  beforeUnmount(element) {
    const state = states.get(element)
    state?.stop()
    state?.anchor.remove()
    states.delete(element)
  },
}

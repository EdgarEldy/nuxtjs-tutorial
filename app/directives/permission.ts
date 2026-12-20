import { ref, watchEffect, type Directive, type Ref, type WatchStopHandle } from 'vue'
import { useAuthStore } from '../stores/auth'

interface PermissionState {
  anchor: Comment
  permission: Ref<string>
  stop: WatchStopHandle
}

const states = new WeakMap<HTMLElement, PermissionState>()

/**
 * Places or removes a gated element while preserving its original DOM position.
 * @param element - The element managed by the directive.
 * @param state - The directive's per-element state.
 * @param allowed - Whether the element should be visible.
 * @returns Nothing; the saved anchor retains the insertion position.
 */
function render(element: HTMLElement, state: PermissionState, allowed: boolean): void {
  if (allowed) {
    const parent = state.anchor.parentNode
    if (parent && element.parentNode !== parent) parent.insertBefore(element, state.anchor.nextSibling)
  } else {
    element.parentNode?.removeChild(element)
  }
}

/**
 * Hides a template element unless the current token grants its required permission.
 */
export const permissionDirective: Directive<HTMLElement, string> = {
  mounted(element, binding) {
    const anchor = document.createComment('v-permission')
    element.parentNode?.insertBefore(anchor, element)
    const permission = ref(binding.value)
    const auth = useAuthStore()
    // A directive does not automatically rerender when store claims change.
    const state: PermissionState = { anchor, permission, stop: () => {} }
    state.stop = watchEffect(() => {
      render(element, state, auth.hasPermission(permission.value))
    }, { flush: 'sync' })
    states.set(element, state)
  },
  updated(element, binding) {
    const state = states.get(element)
    if (state) state.permission.value = binding.value
  },
  beforeUnmount(element) {
    const state = states.get(element)
    state?.stop()
    state?.anchor.remove()
    states.delete(element)
  },
}

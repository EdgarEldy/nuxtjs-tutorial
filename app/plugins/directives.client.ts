import { permissionDirective } from '../directives/permission'
import { roleDirective } from '../directives/role'

// The .client suffix prevents DOM-oriented directives from running during SSR.
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('role', roleDirective)
  nuxtApp.vueApp.directive('permission', permissionDirective)
})

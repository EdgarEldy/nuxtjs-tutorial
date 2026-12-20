<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDisplay, useTheme } from 'vuetify'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const { logout } = useAuth()
// Nuxt auto-imports useRoute for both server rendering and client navigation.
const route = useRoute()
const { mobile } = useDisplay()
const theme = useTheme()
const drawer = ref<boolean | null>(null)
const isDark = computed(() => theme.global.current.value.dark)
const pageTitle = computed(() => {
  const segment = route.path.split('/').filter(Boolean).pop()
  return segment ? segment.charAt(0).toUpperCase() + segment.slice(1) : 'Dashboard'
})
const navigation = [
  { title: 'Dashboard', icon: 'mdi-view-dashboard-outline', to: '/' },
  { title: 'Categories', icon: 'mdi-shape-outline', to: '/categories' },
  { title: 'Products', icon: 'mdi-package-variant-closed', to: '/products' },
  { title: 'Customers', icon: 'mdi-account-group-outline', to: '/customers' },
  { title: 'Orders', icon: 'mdi-receipt-text-outline', to: '/orders' },
]
const administration = [
  { title: 'Users', icon: 'mdi-account-cog-outline', to: '/admin/users' },
  { title: 'Roles', icon: 'mdi-shield-account-outline', to: '/admin/roles' },
  { title: 'Permissions', icon: 'mdi-key-chain-variant', to: '/admin/permissions' },
]

/**
 * Switches between the two themes provided by the Vuetify plugin.
 * @returns Nothing; Vuetify updates its reactive theme.
 */
function toggleTheme(): void {
  theme.global.name.value = isDark.value ? 'light' : 'dark'
}

/**
 * Clears local credentials before waiting for bounded server revocation.
 * @returns A promise that settles after navigation and revocation.
 */
async function signOut(): Promise<void> {
  const revocation = logout()
  await navigateTo('/login')
  await revocation
}
</script>

<template>
  <v-layout class="shop-shell">
    <v-navigation-drawer v-model="drawer" :temporary="mobile" width="248">
      <div class="brand">
        <v-avatar color="primary" rounded="lg" size="38"><v-icon icon="mdi-storefront-outline" /></v-avatar>
        <span>ShopAdmin</span>
      </div>
      <v-divider class="mx-4" />
      <v-list class="navigation" nav>
        <!-- NuxtLink uses file-based routes and client navigation after hydration. -->
        <NuxtLink v-for="item in navigation" :key="item.to" :to="item.to" class="nav-link">
          <v-list-item :prepend-icon="item.icon" :title="item.title" rounded="lg" />
        </NuxtLink>
        <!-- ClientOnly keeps role-dependent controls out of public SSR HTML. -->
        <ClientOnly>
          <div v-role="'ADMIN'" class="admin-navigation">
            <div class="section-label">Administration</div>
            <NuxtLink v-for="item in administration" :key="item.to" :to="item.to" class="nav-link">
              <v-list-item :prepend-icon="item.icon" :title="item.title" rounded="lg" />
            </NuxtLink>
          </div>
        </ClientOnly>
      </v-list>
      <template #append>
        <div class="drawer-footer"><v-icon icon="mdi-shield-check-outline" color="primary" /> Secure workspace</div>
      </template>
    </v-navigation-drawer>

    <v-app-bar flat class="top-bar">
      <v-app-bar-nav-icon aria-label="Toggle navigation" @click="drawer = !drawer" />
      <v-app-bar-title>{{ pageTitle }}</v-app-bar-title>
      <v-spacer />
      <v-btn :icon="isDark ? 'mdi-white-balance-sunny' : 'mdi-moon-waning-crescent'" variant="text" aria-label="Toggle theme" @click="toggleTheme" />
      <ClientOnly>
        <v-menu v-if="auth.isAuthenticated">
          <template #activator="{ props }">
            <v-btn v-bind="props" variant="text">
              <v-avatar color="primary" size="34" class="mr-2">{{ auth.claims?.sub.charAt(0).toUpperCase() }}</v-avatar>
              <span>{{ auth.claims?.sub }}</span>
              <v-icon icon="mdi-chevron-down" class="ml-1" />
            </v-btn>
          </template>
          <v-list density="compact">
            <NuxtLink to="/profile" class="profile-link"><v-list-item prepend-icon="mdi-account-outline" title="View profile" /></NuxtLink>
            <v-list-item prepend-icon="mdi-logout" title="Sign out" @click="signOut" />
          </v-list>
        </v-menu>
        <NuxtLink v-else to="/login" class="profile-link">Sign in</NuxtLink>
      </ClientOnly>
    </v-app-bar>
    <v-main class="shell-main">
      <div class="shell-content">
        <slot />
      </div>
    </v-main>
  </v-layout>
</template>

<style scoped>
.shop-shell { min-height: 100vh; background: rgb(var(--v-theme-background)); }
:deep(.v-navigation-drawer) { color: #f8fafc; background: #1e1b4b; }
.brand { display: flex; align-items: center; gap: 0.75rem; padding: 1.4rem 1.5rem; font-weight: 700; }
.navigation { padding: 1rem 0.8rem; }
.nav-link, .profile-link { color: inherit; text-decoration: none; }
.nav-link { display: block; color: rgba(224, 231, 255, 0.78); }
.nav-link.router-link-exact-active { color: white; background: rgba(var(--v-theme-primary), 0.2); border-radius: 0.5rem; }
.admin-navigation { margin-top: 1.25rem; }
.section-label { padding: 0.65rem 1rem; color: rgba(199, 210, 254, 0.7); font-size: 0.68rem; font-weight: 700; text-transform: uppercase; }
.drawer-footer { margin: 1rem; padding: 0.75rem; border: 1px solid rgba(165, 180, 252, 0.2); border-radius: 0.75rem; }
.top-bar { border-bottom: 1px solid rgba(var(--v-theme-on-surface), 0.08); }
.shell-main { min-width: 0; }
.shell-content { min-width: 0; padding: 2rem; }
@media (max-width: 700px) { .shell-content { padding: 1rem; } }
</style>

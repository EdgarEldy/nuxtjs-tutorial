/**
 * Shares a transient notification within one Nuxt application, never across SSR requests.
 * @returns Reactive snackbar state and an action to display a message.
 */
export function useSnackbar() {
  // useState is scoped to the Nuxt application rather than a server module singleton.
  const visible = useState('snackbar-visible', () => false)
  const message = useState('snackbar-message', () => '')
  const color = useState<'error' | 'success' | 'info'>('snackbar-color', () => 'info')

  /**
   * Displays a user-facing notification using a semantic color.
   * @param text - Message to show.
   * @param tone - Semantic notification color.
   * @returns Nothing; the shared snackbar observes the state.
   */
  function show(text: string, tone: 'error' | 'success' | 'info' = 'info'): void {
    message.value = text
    color.value = tone
    visible.value = true
  }
  return { visible, message, color, show }
}

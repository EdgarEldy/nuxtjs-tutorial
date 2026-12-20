import vue from 'eslint-plugin-vue'
import tseslint from 'typescript-eslint'

// Flat configuration applies Vue template parsing and TypeScript rules together.
export default tseslint.config(
  {
    ignores: ['.nuxt/**', '.output/**', '.data/**', '.nitro/**', '.github/modernize/.runtime/**', 'dist/**', 'node_modules/**', 'coverage/**'],
  },
  ...tseslint.configs.recommended,
  ...vue.configs['flat/essential'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
    rules: { 'vue/multi-word-component-names': 'off' },
  },
)

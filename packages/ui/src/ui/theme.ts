export type Theme = 'light' | 'dark'

const THEME = 'theme'

const initialTheme = (): Theme => {
  const saved = localStorage.getItem(THEME)
  if (saved === 'light' || saved === 'dark') return saved
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

const oppositeOf = (theme: Theme): Theme =>
  theme === 'light' ? 'dark' : 'light'

let current = initialTheme()

export const currentTheme = (): Theme => current

export function initTheme(): void {
  const toggle = document.getElementById('theme-toggle')!
  const show = () => {
    document.documentElement.dataset.theme = current
    toggle.ariaLabel = `Switch to ${oppositeOf(current)} theme`
  }

  toggle.addEventListener('click', () => {
    current = oppositeOf(current)
    localStorage.setItem(THEME, current)
    show()
  })
  show()
}

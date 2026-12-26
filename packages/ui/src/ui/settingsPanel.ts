const SETTINGS_OPEN = 'settingsOpen'

const panel = document.getElementById('settings')!
const toggle = document.getElementById('settings-toggle')!

function setOpen(open: boolean): void {
  panel.classList.toggle('open', open)
  toggle.ariaExpanded = String(open)
  localStorage.setItem(SETTINGS_OPEN, String(open))
}

export function initSettingsPanel(): void {
  setOpen(localStorage.getItem(SETTINGS_OPEN) === 'true')
  toggle.addEventListener('click', () =>
    setOpen(!panel.classList.contains('open'))
  )
  document.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') setOpen(false)
  })
}

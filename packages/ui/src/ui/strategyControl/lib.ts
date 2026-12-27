import { CreateControl, UiStrategyOption } from './models'

export const createOption = (
  value: string,
  text: string
): UiStrategyOption => ({
  value,
  text
})

export const createRow = (
  id: string,
  label: string,
  control: HTMLElement
): HTMLElement => {
  const name = document.createElement('span')
  name.id = `${id}-label`
  name.textContent = label

  control.id = id
  control.setAttribute('aria-labelledby', name.id)

  const row = document.createElement('div')
  row.className = 'setting'
  row.append(name, control)
  return row
}

export const createDropdown: CreateControl = (
  id,
  { label, options },
  currentValue,
  onChange
) => {
  const select = document.createElement('select')
  select.append(...options.map(({ value, text }) => new Option(text, value)))
  select.value = currentValue
  select.addEventListener('change', () => onChange(select.value))
  return createRow(id, label, select)
}

export const createButtonGroup: CreateControl = (
  id,
  { label, options },
  currentValue,
  onChange
) => {
  const buttons = options.map(({ value, text }) => {
    const button = document.createElement('button')
    button.textContent = text
    button.dataset.value = value
    button.ariaPressed = String(value === currentValue)
    button.addEventListener('click', () => {
      for (const other of buttons) other.ariaPressed = String(other === button)
      onChange(value)
    })
    return button
  })

  const group = document.createElement('div')
  group.className = 'button-group'
  group.role = 'group'
  group.append(...buttons)
  return createRow(id, label, group)
}

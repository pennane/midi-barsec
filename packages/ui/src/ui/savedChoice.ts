import { createButtonGroup, createOption } from './strategyControl/lib'
import {
  CreateControl,
  UiStrategyControlConfig
} from './strategyControl/models'

/** A control whose choice is still there after a reload */
export const createSavedControl = (
  createControl: CreateControl,
  id: string,
  config: UiStrategyControlConfig,
  defaultValue: string,
  onChange: (value: string) => void
): HTMLElement => {
  const saved = config.options.find(
    ({ value }) => value === localStorage.getItem(id)
  )
  if (saved) onChange(saved.value)

  return createControl(id, config, saved?.value ?? defaultValue, (value) => {
    localStorage.setItem(id, value)
    onChange(value)
  })
}

export const createSavedChoice = <Value extends string>(
  id: string,
  label: string,
  textByValue: Record<Value, string>,
  defaultValue: NoInfer<Value>,
  createControl: CreateControl = createButtonGroup
) => {
  const isValue = (value: string): value is Value => value in textByValue
  let current: Value = defaultValue

  const options = Object.entries<string>(textByValue).map(([value, text]) =>
    createOption(value, text)
  )
  const control = createSavedControl(
    createControl,
    id,
    { label, options },
    defaultValue,
    (value) => {
      if (isValue(value)) current = value
    }
  )

  return { control, current: () => current }
}

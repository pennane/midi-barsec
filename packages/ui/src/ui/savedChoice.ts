import { createControl, createOption } from './strategyControl/lib'

/** A menu whose choice is still there after a reload */
export const createSavedChoice = <Value extends string>(
  id: string,
  label: string,
  textByValue: Record<Value, string>,
  defaultValue: NoInfer<Value>
) => {
  const isValue = (value: string): value is Value => value in textByValue
  const saved = localStorage.getItem(id) ?? ''
  let current: Value = isValue(saved) ? saved : defaultValue

  const options = Object.entries<string>(textByValue).map(([value, text]) =>
    createOption(value, text)
  )
  const control = createControl(id, { label, options }, current, (value) => {
    if (!isValue(value)) return
    current = value
    localStorage.setItem(id, value)
  })

  return { control, current: () => current }
}

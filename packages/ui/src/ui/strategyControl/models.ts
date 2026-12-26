import { MidiPlayer, MidiPlayerStrategies } from 'player'

export type UiStrategyOption = { value: string; text: string }
export type UiStrategyControlConfig = {
  label: string
  options: readonly UiStrategyOption[]
}

type UiStrategyUpdateHandler = (player: MidiPlayer, value: string) => void

export type CreateControl = (
  id: string,
  config: UiStrategyControlConfig,
  currentValue: string,
  onChange: (value: string) => void
) => HTMLElement

export type UiStrategyControlDefinition = {
  createControl: CreateControl
  config: UiStrategyControlConfig
  handler: UiStrategyUpdateHandler
  getValue: (strategies: MidiPlayerStrategies) => string
}

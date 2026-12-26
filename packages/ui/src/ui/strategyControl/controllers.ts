import { MidiPlayer, MidiPlayerStrategies } from 'player'
import { createButtonGroup, createOption } from './lib'
import { UiStrategyControlDefinition } from './models'

const updateControllersStrategy = (player: MidiPlayer, value: string): void => {
  const type = value as 'enabled' | 'disabled'
  player.updateStrategies({ controllers: { type } })
}

const getControllersValue = (strategies: MidiPlayerStrategies): string => {
  return strategies.controllers.type
}

export const controllersStrategy: UiStrategyControlDefinition = {
  createControl: createButtonGroup,
  config: {
    label: 'Controllers',
    options: [
      createOption('enabled', 'on'),
      createOption('disabled', 'off')
    ] as const
  },
  handler: updateControllersStrategy,
  getValue: getControllersValue
}

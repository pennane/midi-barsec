import { MidiPlayer, MidiPlayerStrategies } from 'player'
import { createButtonGroup, createOption } from './lib'
import { UiStrategyControlDefinition } from './models'

const updatePercussionStrategy = (player: MidiPlayer, value: string): void => {
  const type = value as 'enabled' | 'disabled'
  player.updateStrategies({ percussion: { type } })
}

const getPercussionValue = (strategies: MidiPlayerStrategies): string => {
  return strategies.percussion.type
}

export const percussionStrategy: UiStrategyControlDefinition = {
  createControl: createButtonGroup,
  config: {
    label: 'Drums',
    options: [
      createOption('enabled', 'on'),
      createOption('disabled', 'off')
    ] as const
  },
  handler: updatePercussionStrategy,
  getValue: getPercussionValue
}

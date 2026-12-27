import { ControllerGroup } from 'player'
import { createButtonGroup, createOption } from './lib'
import { UiStrategyControlDefinition } from './models'

const createControllerStrategy = (
  group: ControllerGroup,
  label: string,
  textWhenIgnored: string
): UiStrategyControlDefinition => ({
  createControl: createButtonGroup,
  config: {
    label,
    options: [
      createOption('enabled', 'as written'),
      createOption('disabled', textWhenIgnored)
    ]
  },
  handler: (player, value) => {
    const type = value as 'enabled' | 'disabled'
    player.updateStrategies({ [group]: { type } })
  },
  getValue: (strategies) => strategies[group].type
})

export const mixStrategy = createControllerStrategy('mix', 'Mix', 'flat')
export const pedalStrategy = createControllerStrategy('pedal', 'Pedal', 'off')
export const vibratoStrategy = createControllerStrategy(
  'vibrato',
  'Vibrato',
  'off'
)

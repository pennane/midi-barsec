import { SoundStyle } from 'player'
import { createButtonGroup, createOption } from './lib'
import { UiStrategyControlDefinition } from './models'

export const styleStrategy: UiStrategyControlDefinition = {
  createControl: createButtonGroup,
  config: {
    label: 'Style',
    options: [
      createOption('chiptune', 'chiptune'),
      createOption('rich', 'richer')
    ]
  },
  handler: (player, value) =>
    player.updateStrategies({ style: value as SoundStyle }),
  getValue: ({ style }) => style
}

import { ReverbAmount } from 'player'
import { createButtonGroup, createOption } from './lib'
import { UiStrategyControlDefinition } from './models'

export const reverbStrategy: UiStrategyControlDefinition = {
  createControl: createButtonGroup,
  config: {
    label: 'Reverb',
    options: [
      createOption('as written', 'as written'),
      createOption('more', 'more'),
      createOption('off', 'off')
    ]
  },
  handler: (player, value) =>
    player.updateStrategies({ reverb: value as ReverbAmount }),
  getValue: ({ reverb }) => reverb
}

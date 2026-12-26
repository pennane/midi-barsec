import { isSoundName, SOUNDS } from 'player'
import { createDropdown, createOption } from './lib'
import { UiStrategyControlDefinition } from './models'

const AS_WRITTEN = 'as written'

export const playAsStrategy: UiStrategyControlDefinition = {
  createControl: createDropdown,
  config: {
    label: 'Play as',
    options: [AS_WRITTEN, ...Object.keys(SOUNDS)].map((name) =>
      createOption(name, name)
    )
  },
  handler: (player, value) =>
    player.updateStrategies({ playAs: isSoundName(value) ? value : undefined }),
  getValue: ({ playAs }) => playAs ?? AS_WRITTEN
}

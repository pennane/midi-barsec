import { MidiPlayer } from 'player'
import { createSavedControl } from '../savedChoice'
import { controllersStrategy } from './controllers'
import { instrumentsStrategy } from './instruments'
import { percussionStrategy } from './percussion'

const strategies = {
  instruments: instrumentsStrategy,
  percussion: percussionStrategy,
  controllers: controllersStrategy
} as const

export function initStrategyControl(player: MidiPlayer): void {
  const defaults = player.currentStrategies()

  const controls = Object.entries(strategies).map(([type, strategy]) =>
    createSavedControl(
      strategy.createControl,
      `${type}-strategy`,
      strategy.config,
      strategy.getValue(defaults),
      (value) => strategy.handler(player, value)
    )
  )

  document.getElementById('sound-settings')!.append(...controls)
}

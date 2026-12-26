import { MidiPlayer } from 'player'
import { createSavedControl } from '../savedChoice'
import { controllersStrategy } from './controllers'
import { percussionStrategy } from './percussion'
import { playAsStrategy } from './playAs'
import { styleStrategy } from './style'

const strategies = {
  style: styleStrategy,
  playAs: playAsStrategy,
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

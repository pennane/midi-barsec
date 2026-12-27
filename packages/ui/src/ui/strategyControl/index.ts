import { MidiPlayer } from 'player'
import { createSavedControl } from '../savedChoice'
import { mixStrategy, pedalStrategy, vibratoStrategy } from './controllers'
import { percussionStrategy } from './percussion'
import { playAsStrategy } from './playAs'
import { reverbStrategy } from './reverb'
import { styleStrategy } from './style'

const strategies = {
  style: styleStrategy,
  playAs: playAsStrategy,
  percussion: percussionStrategy,
  mix: mixStrategy,
  pedal: pedalStrategy,
  vibrato: vibratoStrategy,
  reverb: reverbStrategy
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

import { MidiPlayer } from 'player'
import { OwnSounds } from '../../ownSounds'
import { createSavedControl } from '../savedChoice'
import { mixStrategy, pedalStrategy, vibratoStrategy } from './controllers'
import { percussionStrategy } from './percussion'
import { createPlayAsControl } from './playAs'
import { reverbStrategy } from './reverb'
import { styleStrategy } from './style'
import { UiStrategyControlDefinition } from './models'

const strategies = {
  percussion: percussionStrategy,
  mix: mixStrategy,
  pedal: pedalStrategy,
  vibrato: vibratoStrategy,
  reverb: reverbStrategy
} as const

export function initStrategyControl(
  player: MidiPlayer,
  ownSounds: OwnSounds
): void {
  const defaults = player.currentStrategies()

  const createControl = (type: string, strategy: UiStrategyControlDefinition) =>
    createSavedControl(
      strategy.createControl,
      `${type}-strategy`,
      strategy.config,
      strategy.getValue(defaults),
      (value) => strategy.handler(player, value)
    )

  document
    .getElementById('sound-settings')!
    .append(
      createControl('style', styleStrategy),
      createPlayAsControl(player, ownSounds),
      ...Object.entries(strategies).map(([type, strategy]) =>
        createControl(type, strategy)
      )
    )
}

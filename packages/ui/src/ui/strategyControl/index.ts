import { MidiPlayer } from 'player'
import { SoundPicks } from '../../soundPicks'
import { createSavedControl } from '../savedChoice'
import { createExpressionControls } from './expression'
import { UiStrategyControlDefinition } from './models'
import { percussionStrategy } from './percussion'
import { createPlayAsControl } from './playAs'
import { reverbStrategy } from './reverb'
import { styleStrategy } from './style'

export function initStrategyControl(
  player: MidiPlayer,
  soundPicks: SoundPicks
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
      createPlayAsControl(soundPicks),
      createControl('percussion', percussionStrategy),
      ...createExpressionControls(player),
      createControl('reverb', reverbStrategy)
    )
}

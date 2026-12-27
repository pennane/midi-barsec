import { isOwnSoundId, isSoundName, MidiPlayer, songSoundOf } from 'player'
import { OwnSounds } from '../../ownSounds'
import { createSoundOptions } from '../soundMenu'
import { createRow } from './lib'

const PLAY_AS = 'playAs-strategy'
const AS_WRITTEN = 'as written'

export const createPlayAsControl = (
  player: MidiPlayer,
  ownSounds: OwnSounds
): HTMLElement => {
  const select = document.createElement('select')

  const pick = (sound: string) => {
    const playAs =
      isSoundName(sound) || isOwnSoundId(sound) ? sound : AS_WRITTEN
    player.updateStrategies({ playAs })
  }

  const update = () => {
    const strategies = player.currentStrategies()
    select.replaceChildren(
      new Option(AS_WRITTEN),
      ...createSoundOptions(strategies)
    )
    select.value = songSoundOf(strategies)
  }

  pick(localStorage.getItem(PLAY_AS) ?? AS_WRITTEN)
  update()
  ownSounds.onChange(update)
  select.addEventListener('change', () => {
    localStorage.setItem(PLAY_AS, select.value)
    pick(select.value)
  })

  return createRow(PLAY_AS, 'Play as', select)
}

import { isSoundName } from '../../builtInSounds'
import { isOwnSoundId } from '../../ownSounds'
import { SoundPicks } from '../../soundPicks'
import { createSoundOptions } from '../soundMenu'
import { createRow } from './lib'

const PLAY_AS = 'playAs-strategy'
const AS_WRITTEN = 'as written'

export const createPlayAsControl = (soundPicks: SoundPicks): HTMLElement => {
  const select = document.createElement('select')

  const pick = (sound: string) =>
    soundPicks.pickForSong(
      isSoundName(sound) || isOwnSoundId(sound) ? sound : AS_WRITTEN
    )

  const update = () => {
    select.replaceChildren(
      new Option(AS_WRITTEN),
      ...createSoundOptions(soundPicks.ownSounds)
    )
    select.value = soundPicks.songSound()
  }

  pick(localStorage.getItem(PLAY_AS) ?? AS_WRITTEN)
  update()
  soundPicks.ownSounds.onChange(update)
  select.addEventListener('change', () => {
    localStorage.setItem(PLAY_AS, select.value)
    pick(select.value)
  })

  return createRow(PLAY_AS, 'Play as', select)
}

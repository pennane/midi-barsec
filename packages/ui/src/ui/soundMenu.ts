import { SOUNDS } from '../builtInSounds'
import { isOwnSoundId, OwnSounds } from '../ownSounds'
import { SoundChoice } from '../soundPicks'

export const soundName = (
  { sounds }: OwnSounds,
  sound: SoundChoice
): string =>
  isOwnSoundId(sound) ? (sounds.get(sound)?.name ?? sound) : sound

const createGroup = (label: string, options: HTMLOptionElement[]) => {
  const group = document.createElement('optgroup')
  group.label = label
  group.append(...options)
  return group
}

/** Everything a song or a channel can be played with, own sounds first */
export const createSoundOptions = ({ sounds }: OwnSounds): HTMLElement[] => {
  const builtIn = Object.keys(SOUNDS).map((sound) => new Option(sound))
  if (sounds.size === 0) return builtIn

  const own = [...sounds].map(([id, { name }]) => new Option(name, id))
  return [createGroup('own', own), createGroup('built in', builtIn)]
}

import {
  isOwnSoundId,
  MidiPlayerStrategies,
  SoundChoice,
  SOUNDS
} from 'player'

export const soundName = (
  { ownSounds }: MidiPlayerStrategies,
  sound: SoundChoice
): string =>
  isOwnSoundId(sound) ? (ownSounds.get(sound)?.name ?? sound) : sound

const createGroup = (label: string, options: HTMLOptionElement[]) => {
  const group = document.createElement('optgroup')
  group.label = label
  group.append(...options)
  return group
}

/** Everything a song or a channel can be played with, own sounds first */
export const createSoundOptions = ({
  ownSounds
}: MidiPlayerStrategies): HTMLElement[] => {
  const builtIn = Object.keys(SOUNDS).map((sound) => new Option(sound))
  if (ownSounds.size === 0) return builtIn

  const own = [...ownSounds].map(([id, { name }]) => new Option(name, id))
  return [createGroup('own', own), createGroup('built in', builtIn)]
}

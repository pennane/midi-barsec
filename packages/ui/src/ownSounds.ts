import { MidiPlayer, OwnSound, OwnSoundId, SynthConfig } from 'player'

const OWN_SOUNDS = 'ownSounds'

/** JSON has no Infinity and saves it as null, which no other setting uses */
export const parseOwnSounds = (
  saved: string | null
): Map<OwnSoundId, OwnSound> =>
  new Map(
    JSON.parse(saved ?? '[]', (_, value: unknown) =>
      value === null ? Infinity : value
    ) as [OwnSoundId, OwnSound][]
  )

export const formatOwnSounds = (
  sounds: ReadonlyMap<OwnSoundId, OwnSound>
): string => JSON.stringify([...sounds])

/** 'guitar' is 'guitar 2' if there already is one */
export const unusedName = (name: string, used: readonly string[]): string => {
  if (!used.includes(name)) return name
  let number = 2
  while (used.includes(`${name} ${number}`)) number++
  return `${name} ${number}`
}

/** Saved in the browser, and given to the player whenever they change */
export class OwnSounds {
  sounds = parseOwnSounds(localStorage.getItem(OWN_SOUNDS))
  private readonly listeners: (() => void)[] = []

  constructor(private readonly player: MidiPlayer) {
    player.updateOwnSounds(this.sounds)
  }

  onChange(listener: () => void): void {
    this.listeners.push(listener)
  }

  add(name: string, synth: SynthConfig): OwnSoundId {
    const id: OwnSoundId = `own ${crypto.randomUUID()}`
    const usedNames = [...this.sounds.values()].map(({ name }) => name)
    this.set(id, { name: unusedName(name, usedNames), synth })
    return id
  }

  set(id: OwnSoundId, sound: OwnSound): void {
    this.replace(new Map(this.sounds).set(id, sound))
  }

  remove(id: OwnSoundId): void {
    const sounds = new Map(this.sounds)
    sounds.delete(id)
    this.replace(sounds)
  }

  private replace(sounds: Map<OwnSoundId, OwnSound>): void {
    this.sounds = sounds
    localStorage.setItem(OWN_SOUNDS, formatOwnSounds(sounds))
    this.player.updateOwnSounds(sounds)
    for (const listener of this.listeners) listener()
  }
}

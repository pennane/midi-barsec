import {
  MidiPlayer,
  oneWave,
  OwnSound,
  OwnSoundId,
  PLAIN,
  SynthConfig,
  Wave,
  WaveShape
} from 'player'

const OWN_SOUNDS = 'ownSounds'

type PlainSynth = Omit<SynthConfig, keyof typeof PLAIN>
type SynthWithOneWave = Omit<PlainSynth, 'waves'> & { wave: WaveShape }
type SynthWithSharedEnvelope = Omit<PlainSynth, 'waves'> & {
  waves: Omit<Wave, 'envelope'>[]
}
/** Sounds stay as they were saved until one of them changes */
type SavedSound = {
  name: string
  synth: SynthConfig | PlainSynth | SynthWithSharedEnvelope | SynthWithOneWave
}

const upgradeSynth = (synth: SavedSound['synth']): SynthConfig => {
  if ('waves' in synth) {
    const waves = synth.waves.map(
      (wave): Wave => ({ envelope: { type: 'shared' }, ...wave })
    )
    return { ...PLAIN, ...synth, waves }
  }
  const { wave, ...rest } = synth
  return { ...PLAIN, ...rest, waves: oneWave(wave) }
}

/** JSON has no Infinity and saves it as null, which no other setting uses */
export const parseOwnSounds = (
  saved: string | null
): Map<OwnSoundId, OwnSound> =>
  new Map(
    (
      JSON.parse(saved ?? '[]', (_, value: unknown) =>
        value === null ? Infinity : value
      ) as [OwnSoundId, SavedSound][]
    ).map(([id, { name, synth }]) => [id, { name, synth: upgradeSynth(synth) }])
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

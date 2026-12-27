import { ChannelSounds, MidiPlayer } from 'player'
import { expect, test, vi } from 'vitest'
import { SOUNDS } from '../src/builtInSounds'
import { OwnSounds } from '../src/ownSounds'
import { SoundPicks } from '../src/soundPicks'

const createPicks = () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
  let channelSounds: ChannelSounds = {}
  const player = {
    outputs: { channels: [{}, {}, {}] },
    setChannelSounds: (sounds: ChannelSounds) => (channelSounds = sounds)
  } as unknown as MidiPlayer
  const ownSounds = new OwnSounds()
  const picks = new SoundPicks(player, ownSounds)
  const played = () =>
    [0, 1, 2].map((channel) => channelSounds[channel]?.chiptune.config)
  return { picks, ownSounds, played }
}

const sine = SOUNDS.sine.chiptune.config
const square = SOUNDS.square.chiptune.config

test('a sound picked for one channel wins over the one for the song', () => {
  const { picks, played } = createPicks()
  picks.pickForSong('square')
  picks.pickForChannels({ 0: 'as written', 1: 'sine' })
  expect(played()).toEqual([undefined, sine, square])
})

test('a removed own sound plays like the rest of the song', () => {
  const { picks, ownSounds, played } = createPicks()
  const id = ownSounds.add('my sine', sine)
  picks.pickForSong('square')
  picks.pickForChannels({ 1: id })
  expect(played()).toEqual([square, sine, square])

  ownSounds.remove(id)
  expect(picks.soundOf(1)).toBe('square')
  expect(played()).toEqual([square, square, square])
})

test('editing an own sound reaches the player', () => {
  const { picks, ownSounds, played } = createPicks()
  const id = ownSounds.add('mine', sine)
  picks.pickForSong(id)
  ownSounds.set(id, { ...ownSounds.sounds.get(id)!, synth: square })
  expect(played()).toEqual([square, square, square])
})

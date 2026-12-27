import { expect, test } from 'vitest'
import { SOUNDS } from '../src/builtInSounds'
import {
  formatOwnSounds,
  OwnSound,
  OwnSoundId,
  parseOwnSounds,
  unusedName
} from '../src/ownSounds'

test('every built-in sound survives being saved as an own sound', () => {
  const sounds = new Map<OwnSoundId, OwnSound>(
    Object.entries(SOUNDS).map(([name, { rich }]) => [
      `own ${name}`,
      { name, synth: rich.config, original: SOUNDS.square.chiptune.config }
    ])
  )
  expect(parseOwnSounds(formatOwnSounds(sounds))).toEqual(sounds)
  expect(parseOwnSounds(null)).toEqual(new Map())
})

test('own sounds started from the same sound get different names', () => {
  expect(unusedName('my bass', [])).toBe('my bass')
  expect(unusedName('my bass', ['my bass', 'my bass 2'])).toBe('my bass 3')
})

test('sounds saved before waves had envelopes, or friends, still open', () => {
  const { waves, vibrato, breath, ...synth } = SOUNDS.square.chiptune.config
  const [{ shape, semitones, level }] = waves
  const older = [
    { ...synth, wave: shape },
    { ...synth, waves: [{ shape, semitones, level }] }
  ]
  for (const saved of older) {
    const json = JSON.stringify([['own a', { name: 'a', synth: saved }]])
    expect(parseOwnSounds(json).get('own a')?.synth).toEqual({
      ...synth,
      vibrato,
      breath,
      waves
    })
  }
})

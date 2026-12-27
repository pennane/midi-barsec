import { OwnSound, OwnSoundId, SOUNDS } from 'player'
import { expect, test } from 'vitest'
import { formatOwnSounds, parseOwnSounds, unusedName } from '../src/ownSounds'

test('every built-in sound survives being saved as an own sound', () => {
  const sounds = new Map<OwnSoundId, OwnSound>(
    Object.entries(SOUNDS).map(([name, { rich }]) => [
      `own ${name}`,
      { name, synth: rich.config }
    ])
  )
  expect(parseOwnSounds(formatOwnSounds(sounds))).toEqual(sounds)
  expect(parseOwnSounds(null)).toEqual(new Map())
})

test('own sounds started from the same sound get different names', () => {
  expect(unusedName('my bass', [])).toBe('my bass')
  expect(unusedName('my bass', ['my bass', 'my bass 2'])).toBe('my bass 3')
})

test('sounds saved with a single wave still open', () => {
  const { waves, ...synth } = SOUNDS.square.chiptune.config
  const saved = [['own a', { name: 'a', synth: { ...synth, wave: 'square' } }]]
  expect(parseOwnSounds(JSON.stringify(saved)).get('own a')).toEqual({
    name: 'a',
    synth: { ...synth, waves }
  })
})

import { Spec } from 'parser'
import { expect, test } from 'vitest'
import {
  createSound,
  oneWave,
  plainSound,
  synthsForProgramNumber
} from '../src'
import { processEvent } from '../src/processors/eventProcessors'
import {
  bendFullyUp,
  createTestContext,
  createTestPlayer,
  endOfTrack,
  fadeStartOf,
  loudnessOf,
  noteOff,
  noteOn
} from './helpers'

const plain = plainSound('square').chiptune.config
const waves = (oscillators: unknown[]) =>
  (oscillators as OscillatorNode[]).map(({ type }) => type)

test('only changes to a sound in use interrupt the song', async () => {
  const { player, oscillators } = await createTestPlayer(
    [500, noteOn(40)],
    [500, endOfTrack()]
  )
  const triangle = plainSound('triangle')
  player.setChannelSounds({ 0: triangle })
  await player.play()
  expect(oscillators).toHaveLength(1)

  player.setChannelSounds({ 0: triangle, 1: plainSound('sawtooth') })
  player.setChannelSounds({ 0: createSound(triangle.chiptune.config) })
  expect(oscillators).toHaveLength(1)

  player.setChannelSounds({ 0: plainSound('sawtooth') })
  expect(waves(oscillators)).toEqual(['triangle', 'sawtooth'])
})

test('a second wave keeps its level, and its distance when bent', () => {
  const { ctx, oscillators } = createTestContext()
  const synth = {
    ...plain,
    waves: [
      ...oneWave('square'),
      {
        shape: 'sine' as const,
        semitones: -12,
        level: 0.5,
        envelope: { type: 'shared' as const }
      }
    ]
  }
  ctx.strategies.channelSounds = { 0: createSound(synth) }

  processEvent(ctx, noteOn(60))
  processEvent(ctx, bendFullyUp())

  const [first, second] = oscillators
  expect(waves(oscillators)).toEqual(['square', 'sine'])
  expect(second.frequency.value).toBe(first.frequency.value)
  expect(second.detune.value - first.detune.value).toBe(-1200)
  expect(loudnessOf(second)).toBeCloseTo(loudnessOf(first) / 2)
})

test('a wave with its own envelope fades while the others are held', () => {
  const { ctx, oscillators } = createTestContext()
  const [square] = oneWave('square')
  const envelope = {
    attack: 0,
    decay: 0,
    sustain: {
      type: 'ring',
      level: 1,
      seconds: 1,
      halvingSemitones: Infinity
    }
  } as const
  const synth = {
    ...plain,
    waves: [square, { ...square, envelope: { type: 'own' as const, envelope } }]
  }
  ctx.strategies.channelSounds = { 0: createSound(synth) }

  processEvent(ctx, noteOn(60))

  const [held, fading] = oscillators
  expect(fadeStartOf(held)).toBeUndefined()
  expect(fadeStartOf(fading)).toBe(0)
  expect(loudnessOf(fading)).toBe(loudnessOf(held))
})

test('vibrato and breath stop with the note', () => {
  const { ctx, oscillators, noises } = createTestContext()
  const { Flute } = Spec.GeneralMidiInstrument.Instrument
  ctx.strategies.channelSounds = { 0: synthsForProgramNumber(Flute) }
  ctx.strategies.style = 'rich'

  processEvent(ctx, noteOn(72))
  const [tone, vibrato] = oscillators
  expect(tone.detune.inputs.map(({ gain }) => gain.value)).toContain(14)
  expect(noises).toHaveLength(1)

  processEvent(ctx, noteOff(72))
  expect([tone, vibrato, noises[0]].map(({ stopped }) => stopped)).toEqual([
    true,
    true,
    true
  ])
})

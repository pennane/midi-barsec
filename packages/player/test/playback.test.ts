import { Spec } from 'parser'
import { expect, test, vi } from 'vitest'
import {
  controlChange,
  createTestPlayer,
  endOfTrack,
  loudnessOf,
  noteOff,
  noteOn,
  programChange,
  setTempo
} from './helpers'

const { ChannelVolumeMSB } = Spec.MidiControllerChange
const { Flute, Piccolo } = Spec.GeneralMidiInstrument.Instrument

const A4 = 69
const B4 = 71
const DRUM_CHANNEL = 9
const BASS_DRUM = 36
const HI_HAT = 42
const LOW_TOM = 45
const HALF_VOLUME_GAIN = (64 / 127) ** 2

test('a finished song stops, and plays again from the start', async () => {
  const { player, oscillators, advanceTo } = await createTestPlayer(
    [0, noteOn(A4)],
    [500, noteOff(A4)],
    [0, endOfTrack()]
  )
  const onEnded = vi.fn()
  player.addEventListener('ended', onEnded)

  await player.play()
  advanceTo(0.1)
  player.pause()
  await player.play()
  expect(player.isPlaying()).toBe(true)
  expect(onEnded).not.toHaveBeenCalled()

  advanceTo(2)
  expect(player.isPlaying()).toBe(false)
  expect(onEnded).toHaveBeenCalledOnce()

  await player.play()
  advanceTo(2)
  expect(oscillators.pop()!.startedAt).toBeCloseTo(2)
})

test('one part ending does not stop notes in the others', async () => {
  const { player, oscillators, advanceTo } = await createTestPlayer(
    [0, noteOn(A4)],
    [100, endOfTrack()],
    [2000, noteOn(B4)],
    [3000, noteOff(A4)]
  )

  await player.play()
  advanceTo(0)

  expect(oscillators[0].stopped).toBe(false)
})

test('a channel keeps its output when playback restarts', async () => {
  const { player, oscillators } = await createTestPlayer(
    [0, noteOn(A4, 0)],
    [0, noteOn(A4, 1)],
    [500, endOfTrack()]
  )
  player.setHeard(player.outputs.channels[0], false)

  await player.play()
  player.seek(0)

  const [muted, audible] = oscillators.slice(-2).map(loudnessOf)
  expect(muted).toBe(0)
  expect(audible).toBeGreaterThan(0)
})

test('only the channels and drums played in the song are used', async () => {
  const { player } = await createTestPlayer(
    [0, noteOn(HI_HAT, DRUM_CHANNEL)],
    [0, noteOn(BASS_DRUM, DRUM_CHANNEL)],
    [0, noteOn(A4, 3)]
  )

  expect(player.usedOutputs()).toEqual({
    channels: [{ channel: 3 }],
    drums: ['kick', 'hiHat']
  })
})

test('after seeking, notes come at the right time with earlier settings applied', async () => {
  const { player, oscillators, advanceTo } = await createTestPlayer(
    [0, controlChange(ChannelVolumeMSB, 64)],
    [0, setTempo(60)], // half speed: 1 tick is now 2 ms
    [0, noteOn(A4)],
    [1000, noteOff(A4)],
    [3000, noteOn(B4)], // at 8 seconds
    [1000, endOfTrack()] // at 10 seconds
  )

  await player.play()
  player.seek(0.75) // 7.5 seconds
  advanceTo(0)

  const [, firstNoteAfterSeek] = oscillators
  expect(firstNoteAfterSeek.startedAt).toBeCloseTo(0.5)
  expect(loudnessOf(firstNoteAfterSeek)).toBeCloseTo(HALF_VOLUME_GAIN)
})

test('resuming plays the notes that were queued when paused', async () => {
  const { player, oscillators, advanceTo } = await createTestPlayer(
    [500, noteOn(A4)],
    [5000, endOfTrack()]
  )

  await player.play()
  advanceTo(0.2)
  player.pause()
  advanceTo(10)
  await player.play()
  advanceTo(10)

  const [, afterResuming] = oscillators
  expect(afterResuming.startedAt).toBeCloseTo(10.3)
})

test('pausing silences queued drums', async () => {
  const { player, oscillators, advanceTo } = await createTestPlayer(
    [500, noteOn(BASS_DRUM, DRUM_CHANNEL)],
    [5000, endOfTrack()]
  )

  await player.play()
  advanceTo(0)
  expect(loudnessOf(oscillators[0])).toBeGreaterThan(0)

  player.pause()
  expect(loudnessOf(oscillators[0])).toBe(0)
})

test('silencing one drum leaves the others, also after seeking', async () => {
  const { player, oscillators } = await createTestPlayer(
    [0, noteOn(BASS_DRUM, DRUM_CHANNEL)],
    [0, noteOn(LOW_TOM, DRUM_CHANNEL)],
    [500, endOfTrack()]
  )
  const [kick, tom] = [0, 1]
  player.setHeard(player.outputs.drums.kick, false)

  await player.play()
  expect(loudnessOf(oscillators[kick])).toBe(0)
  expect(loudnessOf(oscillators[tom])).toBeGreaterThan(0)

  player.seek(0)
  const [kickAfterSeek, tomAfterSeek] = oscillators.slice(-2)
  expect(loudnessOf(kickAfterSeek)).toBe(0)
  expect(loudnessOf(tomAfterSeek)).toBeGreaterThan(0)

  player.setHeard(player.outputs.drums.kick, true)
  expect(loudnessOf(kickAfterSeek)).toBeGreaterThan(0)
})

test('a new song starts with nothing silenced', async () => {
  const { player, midi, oscillators } = await createTestPlayer([0, noteOn(A4)])
  player.setHeard(player.outputs.channels[0], false)

  await player.load(midi)
  await player.play()

  expect(player.isHeard(player.outputs.channels[0])).toBe(true)
  expect(loudnessOf(oscillators[0])).toBeGreaterThan(0)
})

test('a channel has the instrument of its first note', async () => {
  const { player } = await createTestPlayer(
    [0, programChange(Piccolo)],
    [0, programChange(Flute)],
    [0, noteOn(A4)],
    [500, programChange(Piccolo)],
    [0, noteOn(A4)]
  )

  expect(player.usedOutputs().channels).toEqual([
    { channel: 0, program: Flute }
  ])
})

test('a queued note tells where and when it will be heard', async () => {
  const { player } = await createTestPlayer([500, noteOn(A4, 3)])
  const queued: unknown[] = []
  player.addEventListener('noteQueued', (note) => queued.push(note))

  await player.play()

  expect(queued).toEqual([
    { output: player.outputs.channels[3], startSeconds: 0.5 }
  ])
})

test('a part keeps its volume when silenced for a while', async () => {
  const { player, oscillators } = await createTestPlayer([0, noteOn(A4)])
  const [channel] = player.outputs.channels
  await player.play()
  const originalLoudness = loudnessOf(oscillators[0])

  player.setVolume(channel, 0.5)
  const turnedDown = loudnessOf(oscillators[0])
  expect(turnedDown).toBeGreaterThan(0)
  expect(turnedDown).toBeLessThan(originalLoudness)

  player.setHeard(channel, false)
  player.setVolume(channel, 0.5)
  expect(loudnessOf(oscillators[0])).toBe(0)

  player.setHeard(channel, true)
  expect(loudnessOf(oscillators[0])).toBe(turnedDown)
})

test('a new song starts with every part at full volume', async () => {
  const { player, midi } = await createTestPlayer([0, noteOn(A4)])
  const [channel] = player.outputs.channels
  player.setVolume(channel, 0.5)

  await player.load(midi)

  expect(player.volumeOf(channel)).toBe(1)
  expect(channel.gate.gain.value).toBe(1)
})

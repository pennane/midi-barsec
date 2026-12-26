import { MidiParser } from 'parser'
import { readTimedEvents } from './timedEvents'
import { isTimeSignatureEvent } from './typeGuards'

export type Beat = { seconds: number; startsBar: boolean }

/** Songs without a time signature are in 4/4, as the MIDI spec says */
export function findBeats(midi: MidiParser): Beat[] {
  const { division } = midi.header
  if (typeof division !== 'number') return []

  const beats: Beat[] = []
  let beatsPerBar = 4
  let ticksPerBeat = division
  let nextBeatTicks = 0
  let beatInBar = 0

  for (const timed of readTimedEvents(midi, division)) {
    const { event, ticks, seconds, secondsPerTick } = timed

    while (nextBeatTicks < ticks) {
      beats.push({
        seconds: seconds - (ticks - nextBeatTicks) * secondsPerTick,
        startsBar: beatInBar === 0
      })
      nextBeatTicks += ticksPerBeat
      beatInBar = (beatInBar + 1) % beatsPerBar
    }

    if (isTimeSignatureEvent(event)) {
      const beatsPerWholeNote = 2 ** event.data.getUint8(1)
      beatsPerBar = Math.max(1, event.data.getUint8(0))
      ticksPerBeat = Math.max(1, (division * 4) / beatsPerWholeNote)
      nextBeatTicks = ticks
      beatInBar = 0
    }
  }

  return beats
}

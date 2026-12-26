import { MidiParser, Spec, Util } from 'parser'
import { DEFAULT_TEMPO } from './constants'
import { isTempoEvent } from './typeGuards'

type TimedEvent = {
  event: Spec.MidiTrackEvent
  ticks: number
  seconds: number
  /** Since the previous event */
  secondsPerTick: number
}

export function* readTimedEvents(
  midi: MidiParser,
  ticksPerQuarterNote: number
): Generator<TimedEvent> {
  let secondsPerTick = Util.calculateTickDuration(
    DEFAULT_TEMPO,
    ticksPerQuarterNote
  )
  let ticks = 0
  let seconds = 0

  for (const { event, deltaTime } of midi.reader()) {
    ticks += deltaTime
    seconds += deltaTime * secondsPerTick
    yield { event, ticks, seconds, secondsPerTick }

    if (isTempoEvent(event)) {
      const tempo = Util.readUint24BE(event.data, 0)
      secondsPerTick = Util.calculateTickDuration(tempo, ticksPerQuarterNote)
    }
  }
}

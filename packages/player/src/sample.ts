import { createSoundChannel } from './channel'
import { SoundContext } from './models'
import { createSynth, SynthConfig } from './sounds/synth'

const START_DELAY_SECONDS = 0.05
const VELOCITY = 0.8

/** A chord one note at a time, then a low note to hear how it is held */
const SAMPLE_NOTES = [
  { noteNumber: 60, startSeconds: 0, heldSeconds: 0.25 },
  { noteNumber: 64, startSeconds: 0.25, heldSeconds: 0.25 },
  { noteNumber: 67, startSeconds: 0.5, heldSeconds: 0.25 },
  { noteNumber: 48, startSeconds: 0.75, heldSeconds: 1.25 }
] as const

/** Plays one sample at a time, a new one cuts the previous */
export const createSampler = (
  audioContext: AudioContext,
  destination: AudioNode
) => {
  let cutPrevious = () => {}

  return (config: SynthConfig): void => {
    cutPrevious()
    const synth = createSynth(config)
    const channel = createSoundChannel(audioContext, destination)
    const sampleStart = audioContext.currentTime + START_DELAY_SECONDS

    const at = (seconds: number): SoundContext => ({
      audioContext,
      scheduledTime: sampleStart + seconds
    })

    const notes = SAMPLE_NOTES.map(
      ({ noteNumber, startSeconds, heldSeconds }) => {
        const note = synth.playNote(at(startSeconds), channel, {
          noteNumber,
          velocity: VELOCITY
        })
        synth.stopNote(at(startSeconds + heldSeconds), channel, note, {
          reapplied: false
        })
        return note
      }
    )

    cutPrevious = () => {
      channel.gain.disconnect()
      for (const { sources } of notes) {
        for (const source of sources) source.stop()
      }
    }
  }
}

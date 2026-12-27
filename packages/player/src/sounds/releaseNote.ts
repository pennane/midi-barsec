import { Note, SoundChannel, SoundContext } from '../models'

const NEARLY_SILENT = 0.001

export const releaseNote = (
  ctx: SoundContext,
  channel: SoundChannel,
  note: Note,
  fadeSeconds: number
) => {
  const stopTime = ctx.scheduledTime + fadeSeconds
  note.releaseGain.gain.setValueAtTime(1, ctx.scheduledTime)
  note.releaseGain.gain.exponentialRampToValueAtTime(NEARLY_SILENT, stopTime)
  for (const source of note.sources) source.stop(stopTime)
  channel.notes.delete(note.noteNumber)
}

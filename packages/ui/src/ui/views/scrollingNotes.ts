import { Beat, Part, SongNote } from 'player'

const SHOWN_SECONDS = 7
/** Where on the screen notes are played, 0 is the left edge */
const PLAYED_AT = 0.35
const MAX_NOTE_HEIGHT = 10
const MIN_NOTE_WIDTH = 3
const DRUM_ROW_HEIGHT = 10
const DRUM_MARGIN = 24
/** Drums have no length of their own */
const DRUM_LIT_SECONDS = 0.12
const PLAYED_OPACITY = 0.3
const UPCOMING_OPACITY = 0.5
const SILENCED_OPACITY = 0.12
const BEAT_OPACITY = 0.05
const BAR_OPACITY = 0.14
const PLAYED_AT_OPACITY = 0.4

type Size = { width: number; height: number }
export type PartLook = { color: string; isHeard: boolean }
type Song = {
  notes: readonly SongNote[]
  beats: readonly Beat[]
  seconds: number
}

const isDrum = ({ part }: SongNote): boolean => typeof part === 'string'

const pitchRangeOf = (notes: readonly SongNote[]) => {
  const pitches = notes
    .filter((note) => !isDrum(note))
    .map(({ noteNumber }) => noteNumber)
  return pitches.reduce(
    ({ lowest, highest }, pitch) => ({
      lowest: Math.min(lowest, pitch),
      highest: Math.max(highest, pitch)
    }),
    { lowest: 127, highest: 0 }
  )
}

/** Notes move left and light up when they are played, high ones on top */
export const createScrollingNotes = () => {
  let measuredNotes: readonly SongNote[] | undefined
  let range = { lowest: 0, highest: 127 }

  const draw = (
    ctx: CanvasRenderingContext2D,
    { width, height }: Size,
    { notes, beats, seconds: songSeconds }: Song,
    looks: ReadonlyMap<Part, PartLook>,
    lineColor: string
  ) => {
    if (notes !== measuredNotes) {
      range = pitchRangeOf(notes)
      measuredNotes = notes
    }

    const drumRows = [...looks.keys()].filter(
      (part) => typeof part === 'string'
    )
    const drumHeight =
      drumRows.length > 0 ? drumRows.length * DRUM_ROW_HEIGHT + DRUM_MARGIN : 0
    const pitchCount = Math.max(1, range.highest - range.lowest + 1)
    const pitchHeight = (height - drumHeight) / pitchCount

    const xOf = (seconds: number) =>
      ((seconds - songSeconds) / SHOWN_SECONDS + PLAYED_AT) * width
    const firstSeconds = songSeconds - PLAYED_AT * SHOWN_SECONDS
    const lastSeconds = firstSeconds + SHOWN_SECONDS

    const drawLine = (x: number, opacity: number) => {
      ctx.globalAlpha = opacity
      ctx.fillRect(x, 0, 1, height)
    }
    ctx.fillStyle = lineColor
    for (const { seconds, startsBar } of beats) {
      if (seconds > lastSeconds) break
      if (seconds < firstSeconds) continue
      drawLine(xOf(seconds), startsBar ? BAR_OPACITY : BEAT_OPACITY)
    }
    drawLine(Math.round(xOf(songSeconds)), PLAYED_AT_OPACITY)

    for (const note of notes) {
      const { part, noteNumber, startSeconds } = note
      if (startSeconds > lastSeconds) break
      const endSeconds = isDrum(note)
        ? startSeconds + DRUM_LIT_SECONDS
        : note.endSeconds
      const look = looks.get(part)
      if (endSeconds < firstSeconds || !look) continue

      const isUpcoming = startSeconds > songSeconds
      const isPlayed = endSeconds < songSeconds
      ctx.fillStyle = look.color
      if (!look.isHeard) ctx.globalAlpha = SILENCED_OPACITY
      else if (isUpcoming) ctx.globalAlpha = UPCOMING_OPACITY
      else ctx.globalAlpha = isPlayed ? PLAYED_OPACITY : 1

      const x = xOf(startSeconds)
      if (typeof part === 'string') {
        const row = drumRows.indexOf(part)
        const y = height - (drumRows.length - row) * DRUM_ROW_HEIGHT
        ctx.fillRect(x, y + 2, MIN_NOTE_WIDTH, DRUM_ROW_HEIGHT - 4)
      } else {
        const noteWidth = Math.max(MIN_NOTE_WIDTH, xOf(endSeconds) - x - 1)
        const noteHeight = Math.min(
          MAX_NOTE_HEIGHT,
          Math.max(2, pitchHeight - 1)
        )
        const y = (range.highest - noteNumber + 0.5) * pitchHeight
        ctx.fillRect(x, y - noteHeight / 2, noteWidth, noteHeight)
      }
    }
  }

  return { draw }
}

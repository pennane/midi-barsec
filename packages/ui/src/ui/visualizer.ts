import { DRUM_GROUPS, MidiPlayer, Output, Part, UsedOutputs } from 'player'
import { Playlist } from '../playlist'
import { SoundPicks } from '../soundPicks'
import { Area, layOutGrid } from './gridLayout'
import { PALETTES } from './palettes'
import { createPartButtons } from './partButtons'
import { createSavedChoice } from './savedChoice'
import { SoundEditor } from './soundEditor'
import {
  heightOf,
  isSilent,
  peakOf,
  pickSteadyPart,
  smoothed,
  visibleLength
} from './steadyWave'
import { createDropdown } from './strategyControl/lib'
import { currentTheme } from './theme'
import { createScrollingNotes, PartLook } from './views/scrollingNotes'

const SAMPLE_COUNT = 4096
const MAX_DRAWN_SAMPLE_COUNT = 1024
const SILENT_CHANNEL_OPACITY = 0.45
/** Dimmer than anything heard, even a silent channel */
const SILENCED_OPACITY = 0.17
const FADE_PER_FRAME = 0.3
/** Shorter than this would miss sound between frames */
const FRAME_SECONDS = 1 / 60
const GRID_GAP = 16
const MAX_GRID_CYCLES = 10
const NOTES_ASPECT_RATIO = 1.8

type WaveStyle = {
  lineWidth: number
  silentOpacity: number
  /** Not for drums, their noise would shrink */
  isSmooth: boolean
}
type Wave = WaveStyle & {
  analyser: AnalyserNode
  drawnSamples: Float32Array
  opacity: number
  queuedNoteStarts: number[]
  noteStartSeconds: number
}
type OutputWave = Wave & { output: Output }
type PaintedWave = { wave: Wave; color: string; isHeard: boolean }

const display = document.getElementById('display')!
const gridSettings = document.getElementById('grid-settings')!
const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d')!
const samples = new Float32Array(SAMPLE_COUNT)

const createWave = (analyser: AnalyserNode, style: WaveStyle): Wave => {
  analyser.fftSize = SAMPLE_COUNT
  return {
    ...style,
    analyser,
    drawnSamples: new Float32Array(MAX_DRAWN_SAMPLE_COUNT),
    opacity: style.silentOpacity,
    queuedNoteStarts: [],
    noteStartSeconds: 0
  }
}

const createOutputWave = (
  output: Output,
  style: Omit<WaveStyle, 'silentOpacity'>
): OutputWave => {
  const analyser = output.sound.context.createAnalyser()
  output.sound.connect(analyser)
  const wave = createWave(analyser, {
    ...style,
    silentOpacity: SILENT_CHANNEL_OPACITY
  })
  return { ...wave, output }
}

/** Matches the screen's own pixels to stay sharp, but draws in CSS pixels */
const clearCanvas = (aspectRatio: number) => {
  canvas.style.setProperty('--aspect-ratio', String(aspectRatio))
  const { clientWidth: width, clientHeight: height } = canvas

  const screenWidth = Math.round(width * devicePixelRatio)
  const screenHeight = Math.round(height * devicePixelRatio)
  if (canvas.width !== screenWidth) canvas.width = screenWidth
  if (canvas.height !== screenHeight) canvas.height = screenHeight

  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
  ctx.clearRect(0, 0, width, height)
  return { width, height }
}

const updateNoteStart = (wave: Wave, nowSeconds: number) => {
  const isHeard = (startSeconds: number) => startSeconds <= nowSeconds
  const heard = wave.queuedNoteStarts.filter(isHeard)
  if (heard.length === 0) return
  wave.noteStartSeconds = Math.max(...heard)
  wave.queuedNoteStarts = wave.queuedNoteStarts.filter(
    (startSeconds) => !isHeard(startSeconds)
  )
}

const updateWave = (wave: Wave, isSteady: boolean, maxCycles = Infinity) => {
  const { currentTime, sampleRate } = wave.analyser.context
  updateNoteStart(wave, currentTime)
  wave.analyser.getFloatTimeDomainData(samples)

  const samplesSinceNoteStart =
    (currentTime - wave.noteStartSeconds) * sampleRate
  const isNewNote = samplesSinceNoteStart < 2 * MAX_DRAWN_SAMPLE_COUNT
  const length =
    isNewNote || maxCycles === Infinity
      ? visibleLength(samples.subarray(-MAX_DRAWN_SAMPLE_COUNT), maxCycles)
      : wave.drawnSamples.length

  wave.drawnSamples = isSteady
    ? pickSteadyPart(
        samples,
        wave.drawnSamples,
        length,
        FRAME_SECONDS * sampleRate
      ).slice()
    : samples.slice(-length)
  wave.opacity = isSilent(wave.drawnSamples)
    ? Math.max(wave.silentOpacity, wave.opacity - FADE_PER_FRAME)
    : 1
}

const drawWave = (
  { wave, color, isHeard }: PaintedWave,
  { x, y, width, height }: Area
) => {
  const { lineWidth, isSmooth } = wave
  const drawnSamples = isSmooth
    ? smoothed(wave.drawnSamples)
    : wave.drawnSamples
  const peak = peakOf(drawnSamples)
  const zoom = peak > 0 ? heightOf(peak) / peak : 0

  ctx.beginPath()
  ctx.lineWidth = lineWidth
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color
  ctx.globalAlpha = isHeard ? wave.opacity : SILENCED_OPACITY
  const xOf = (i: number) => x + (i / drawnSamples.length) * width
  const yOf = (i: number) => y + (0.5 + (drawnSamples[i] * zoom) / 2) * height
  ctx.moveTo(xOf(0), yOf(0))
  for (let i = 1; i < drawnSamples.length - 1; i++) {
    const halfwayX = (xOf(i) + xOf(i + 1)) / 2
    const halfwayY = (yOf(i) + yOf(i + 1)) / 2
    ctx.quadraticCurveTo(xOf(i), yOf(i), halfwayX, halfwayY)
  }
  ctx.stroke()
}

const drawOverlay = (waves: PaintedWave[]) => {
  const area = clearCanvas(1)
  for (const wave of waves) drawWave(wave, { x: 0, y: 0, ...area })
}

const drawGrid = (instruments: PaintedWave[], drums: PaintedWave[]) => {
  const layout = layOutGrid(instruments.length, drums.length)
  const area = clearCanvas(layout.width / layout.height)
  const squareSize = area.width / layout.width

  ;[...instruments, ...drums].forEach((wave, i) => {
    const { x, y, width, height } = layout.cells[i]
    drawWave(wave, {
      x: x * squareSize + GRID_GAP / 2,
      y: y * squareSize + GRID_GAP / 2,
      width: width * squareSize - GRID_GAP,
      height: height * squareSize - GRID_GAP
    })
  })
}

export const initVisualizer = (
  player: MidiPlayer,
  playlist: Playlist,
  soundPicks: SoundPicks,
  soundEditor: SoundEditor,
  analyser: AnalyserNode
) => {
  const combinedWave = createWave(analyser, {
    lineWidth: 2,
    silentOpacity: 1,
    isSmooth: false
  })
  const channelWaves = player.outputs.channels.map((output) =>
    createOutputWave(output, { lineWidth: 2, isSmooth: true })
  )
  const drumWaves = new Map(
    DRUM_GROUPS.map((group) => [
      group,
      createOutputWave(player.outputs.drums[group], {
        lineWidth: 1,
        isSmooth: false
      })
    ])
  )

  const waveByOutput = new Map(
    [...channelWaves, ...drumWaves.values()].map((wave) => [wave.output, wave])
  )
  player.addEventListener('noteQueued', ({ output, startSeconds }) => {
    waveByOutput.get(output)?.queuedNoteStarts.push(startSeconds)
    combinedWave.queuedNoteStarts.push(startSeconds)
  })

  const view = createSavedChoice(
    'visualizer-view',
    'View',
    {
      combined: 'combined',
      overlay: 'overlay',
      grid: 'grid',
      notes: 'notes'
    },
    'combined',
    createDropdown
  )
  const palette = createSavedChoice(
    'visualizer-palette',
    'Colors',
    { blue: 'blue', neon: 'neon' },
    'blue'
  )
  const motion = createSavedChoice(
    'visualizer-motion',
    'Motion',
    { flowing: 'flowing', steady: 'steady' },
    'flowing'
  )
  const names = createSavedChoice(
    'visualizer-names',
    'Names',
    { all: 'all', hover: 'on hover' },
    'all'
  )

  const paint = (waves: OutputWave[], colors: readonly string[]) =>
    waves.map((wave, i) => ({
      wave,
      color: colors[i % colors.length],
      isHeard: player.isHeard(wave.output)
    }))

  const scrollingNotes = createScrollingNotes()
  const partButtons = createPartButtons(
    player,
    playlist,
    soundPicks,
    soundEditor
  )
  let shownOutputs: UsedOutputs | undefined
  let shownStrategies = player.currentStrategies()

  const draw = () => {
    const used = player.usedOutputs()
    if (used !== shownOutputs) {
      partButtons.showOutputs(used)
      shownOutputs = used
    }
    const strategies = player.currentStrategies()
    if (strategies !== shownStrategies) {
      partButtons.updateNames()
      shownStrategies = strategies
    }

    const instruments = used.channels.map(({ channel }) => channelWaves[channel])
    const drums = used.drums.map((group) => drumWaves.get(group)!)
    const isSteady = motion.current() === 'steady'
    const isGrid = view.current() === 'grid'
    const isNotes = view.current() === 'notes'
    for (const wave of instruments) {
      updateWave(wave, isSteady, isGrid ? MAX_GRID_CYCLES : Infinity)
    }
    for (const wave of [combinedWave, ...drums]) updateWave(wave, isSteady)

    const colors = PALETTES[palette.current()][currentTheme()]
    const paintedInstruments = paint(instruments, colors.instruments)
    const paintedDrums = paint(drums, [colors.drums])

    canvas.classList.toggle('large', isGrid || isNotes)
    partButtons.element.hidden = !isGrid
    gridSettings.hidden = !isGrid
    motion.control.hidden = isNotes
    partButtons.element.classList.toggle(
      'names-on-hover',
      names.current() === 'hover'
    )
    switch (view.current()) {
      case 'combined':
        drawOverlay([
          { wave: combinedWave, color: colors.instruments[0], isHeard: true }
        ])
        break
      case 'overlay':
        drawOverlay([...paintedDrums, ...paintedInstruments])
        break
      case 'grid':
        drawGrid(paintedInstruments, paintedDrums)
        break
      case 'notes': {
        const looks = new Map<Part, PartLook>([
          ...used.channels.map(
            ({ channel }, i) => [channel, paintedInstruments[i]] as const
          ),
          ...used.drums.map((group, i) => [group, paintedDrums[i]] as const)
        ])
        const song = {
          notes: player.notes(),
          beats: player.beats(),
          seconds: player.position().currentTime
        }
        const area = clearCanvas(NOTES_ASPECT_RATIO)
        scrollingNotes.draw(ctx, area, song, looks, colors.drums)
      }
    }
    requestAnimationFrame(draw)
  }

  document
    .getElementById('visual-settings')!
    .append(view.control, palette.control, motion.control)
  gridSettings.append(names.control)
  const visualizer = document.createElement('div')
  visualizer.id = 'visualizer'
  visualizer.append(canvas, partButtons.element)
  display.append(visualizer)
  draw()
}

import { DRUM_GROUPS, MidiPlayer, Output } from 'player'
import { PALETTES } from './palettes'
import { createSavedChoice } from './savedChoice'
import {
  heightOf,
  isSilent,
  peakOf,
  pickSteadyPart,
  visibleLength
} from './steadyWave'
import { currentTheme } from './theme'

const SAMPLE_COUNT = 4096
const MAX_DRAWN_SAMPLE_COUNT = 1024
const SILENT_CHANNEL_OPACITY = 0.15
const FADE_PER_FRAME = 0.3
/** Shorter than this would miss sound between frames */
const FRAME_SECONDS = 1 / 60
const GRID_GAP = 16
const MAX_GRID_CYCLES = 10
/** Compared to the instruments */
const DRUM_ROW_HEIGHT = 0.6

type WaveStyle = {
  lineWidth: number
  silentOpacity: number
}
type Wave = WaveStyle & {
  analyser: AnalyserNode
  drawnSamples: Float32Array
  opacity: number
  queuedNoteStarts: number[]
  noteStartSeconds: number
}
type PaintedWave = { wave: Wave; color: string }
type Area = { x: number; y: number; width: number; height: number }

const display = document.getElementById('display')!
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

const createOutputWave = ({ sound }: Output, lineWidth: number): Wave => {
  const analyser = sound.context.createAnalyser()
  sound.connect(analyser)
  return createWave(analyser, {
    lineWidth,
    silentOpacity: SILENT_CHANNEL_OPACITY
  })
}

const paint = (waves: Wave[], colors: readonly string[]): PaintedWave[] =>
  waves.map((wave, i) => ({ wave, color: colors[i % colors.length] }))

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
  { drawnSamples, lineWidth, opacity }: Wave,
  color: string,
  { x, y, width, height }: Area
) => {
  const peak = peakOf(drawnSamples)
  const zoom = peak > 0 ? heightOf(peak) / peak : 0

  ctx.beginPath()
  ctx.lineWidth = lineWidth
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color
  ctx.globalAlpha = opacity
  drawnSamples.forEach((sample, i) => {
    ctx.lineTo(
      x + (i / drawnSamples.length) * width,
      y + (0.5 + (sample * zoom) / 2) * height
    )
  })
  ctx.stroke()
}

const drawOverlay = (waves: PaintedWave[]) => {
  const area = clearCanvas(1)
  for (const { wave, color } of waves) {
    drawWave(wave, color, { x: 0, y: 0, ...area })
  }
}

const drawGrid = (instruments: PaintedWave[], drums: PaintedWave[]) => {
  const columns = Math.max(1, Math.ceil(Math.sqrt(instruments.length)))
  const rows = Math.max(1, Math.ceil(instruments.length / columns))
  const drumRows = drums.length > 0 ? DRUM_ROW_HEIGHT : 0
  const area = clearCanvas(columns / (rows + drumRows))
  const cellSize = area.width / columns

  const cellInCenteredRow = (
    column: number,
    columnCount: number,
    y: number,
    width: number,
    height: number
  ): Area => ({
    x: (area.width - columnCount * width) / 2 + column * width + GRID_GAP / 2,
    y: y + GRID_GAP / 2,
    width: width - GRID_GAP,
    height: height - GRID_GAP
  })

  instruments.forEach(({ wave, color }, i) => {
    const row = Math.floor(i / columns)
    drawWave(
      wave,
      color,
      cellInCenteredRow(
        i % columns,
        Math.min(columns, instruments.length - row * columns),
        row * cellSize,
        cellSize,
        cellSize
      )
    )
  })

  const drumWidth = Math.min(cellSize, area.width / drums.length)
  drums.forEach(({ wave, color }, i) => {
    drawWave(
      wave,
      color,
      cellInCenteredRow(
        i,
        drums.length,
        rows * cellSize,
        drumWidth,
        DRUM_ROW_HEIGHT * cellSize
      )
    )
  })
}

export const initVisualizer = (player: MidiPlayer, analyser: AnalyserNode) => {
  const combinedWave = createWave(analyser, {
    lineWidth: 2,
    silentOpacity: 1
  })
  const channelWaves = player.outputs.channels.map((output) =>
    createOutputWave(output, 2)
  )
  const drumWaves = new Map(
    DRUM_GROUPS.map((group) => [
      group,
      createOutputWave(player.outputs.drums[group], 1)
    ])
  )

  const waveByOutput = new Map<Output, Wave>([
    ...player.outputs.channels.map(
      (output, channel) => [output, channelWaves[channel]] as const
    ),
    ...DRUM_GROUPS.map(
      (group) => [player.outputs.drums[group], drumWaves.get(group)!] as const
    )
  ])
  player.addEventListener('noteQueued', ({ output, startSeconds }) => {
    waveByOutput.get(output)?.queuedNoteStarts.push(startSeconds)
    combinedWave.queuedNoteStarts.push(startSeconds)
  })

  const view = createSavedChoice(
    'visualizer-view',
    'View',
    { combined: 'combined', overlay: 'overlay', grid: 'grid' },
    'combined'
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

  const draw = () => {
    const used = player.usedOutputs()
    const instruments = used.channels.map((channel) => channelWaves[channel])
    const drums = used.drums.map((group) => drumWaves.get(group)!)
    const isSteady = motion.current() === 'steady'
    const isGrid = view.current() === 'grid'
    for (const wave of instruments) {
      updateWave(wave, isSteady, isGrid ? MAX_GRID_CYCLES : Infinity)
    }
    for (const wave of [combinedWave, ...drums]) updateWave(wave, isSteady)

    const colors = PALETTES[palette.current()][currentTheme()]
    const paintedInstruments = paint(instruments, colors.instruments)
    const paintedDrums = paint(drums, [colors.drums])

    canvas.classList.toggle('grid', isGrid)
    switch (view.current()) {
      case 'combined':
        drawOverlay(paint([combinedWave], colors.instruments))
        break
      case 'overlay':
        drawOverlay([...paintedDrums, ...paintedInstruments])
        break
      case 'grid':
        drawGrid(paintedInstruments, paintedDrums)
    }
    requestAnimationFrame(draw)
  }

  document
    .getElementById('visual-settings')!
    .append(view.control, palette.control, motion.control)
  display.append(canvas)
  draw()
}

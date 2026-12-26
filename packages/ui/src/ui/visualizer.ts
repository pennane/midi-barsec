import { DRUM_GROUPS, MidiPlayer } from 'player'
import { PALETTES } from './palettes'
import { createSavedChoice } from './savedChoice'
import { currentTheme } from './theme'
import { firstCycles, isSilent, peakOf, pickSteadyPart } from './steadyWave'

/** Looking further back would find steadier waves, but show old notes */
const SAMPLE_COUNT = 2048
const DRAWN_SAMPLE_COUNT = 1024
const SILENT_CHANNEL_OPACITY = 0.15
const FADE_PER_FRAME = 0.03
const CHANNEL_ZOOM = 1.6
const ZOOM_RECOVERY_PER_FRAME = 0.02
const GRID_GAP = 16
const MAX_GRID_CYCLES = 10
/** Compared to the instruments */
const DRUM_ROW_HEIGHT = 0.6

type WaveStyle = {
  lineWidth: number
  silentOpacity: number
  maxZoom: number
}
type Wave = WaveStyle & {
  analyser: AnalyserNode
  drawnSamples: Float32Array
  opacity: number
  zoom: number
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
    drawnSamples: new Float32Array(DRAWN_SAMPLE_COUNT),
    opacity: style.silentOpacity,
    zoom: style.maxZoom
  }
}

const createOutputWave = (
  output: AudioNode,
  lineWidth: number
): Wave => {
  const analyser = output.context.createAnalyser()
  output.connect(analyser)
  return createWave(analyser, {
    lineWidth,
    silentOpacity: SILENT_CHANNEL_OPACITY,
    maxZoom: CHANNEL_ZOOM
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

/** Shrinks at once when the wave would not fit, and grows back slowly */
const nextZoom = ({ zoom, maxZoom, drawnSamples }: Wave): number => {
  const fittingZoom = Math.min(maxZoom, 1 / peakOf(drawnSamples))
  return Math.min(
    fittingZoom,
    zoom + (maxZoom - zoom) * ZOOM_RECOVERY_PER_FRAME
  )
}

const updateWave = (wave: Wave, isSteady: boolean) => {
  wave.analyser.getFloatTimeDomainData(samples)
  wave.drawnSamples = isSteady
    ? pickSteadyPart(samples, wave.drawnSamples).slice()
    : samples.slice(-DRAWN_SAMPLE_COUNT)
  wave.zoom = nextZoom(wave)
  wave.opacity = isSilent(wave.drawnSamples)
    ? Math.max(wave.silentOpacity, wave.opacity - FADE_PER_FRAME)
    : 1
}

const drawWave = (
  { lineWidth, opacity, zoom }: Wave,
  samples: Float32Array,
  color: string,
  { x, y, width, height }: Area
) => {
  ctx.beginPath()
  ctx.lineWidth = lineWidth
  ctx.lineJoin = 'round'
  ctx.strokeStyle = color
  ctx.globalAlpha = opacity
  samples.forEach((sample, i) => {
    ctx.lineTo(
      x + (i / samples.length) * width,
      y + (0.5 + (sample * zoom) / 2) * height
    )
  })
  ctx.stroke()
}

const drawOverlay = (waves: PaintedWave[]) => {
  const area = clearCanvas(1)
  for (const { wave, color } of waves) {
    drawWave(wave, wave.drawnSamples, color, { x: 0, y: 0, ...area })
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
      firstCycles(wave.drawnSamples, MAX_GRID_CYCLES),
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
      wave.drawnSamples,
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
    silentOpacity: 1,
    maxZoom: 1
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
    for (const wave of [combinedWave, ...instruments, ...drums]) {
      updateWave(wave, isSteady)
    }

    const colors = PALETTES[palette.current()][currentTheme()]
    const paintedInstruments = paint(instruments, colors.instruments)
    const paintedDrums = paint(drums, [colors.drums])

    canvas.classList.toggle('grid', view.current() === 'grid')
    switch (view.current()) {
      case 'combined':
        drawOverlay(paint([combinedWave], colors.instruments))
        break
      case 'overlay':
        drawOverlay([...paintedInstruments, ...paintedDrums])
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

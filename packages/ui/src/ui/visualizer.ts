import { DRUM_GROUPS, MidiPlayer } from 'player'
import { createSavedChoice } from './savedChoice'
import { isSilent, peakOf, pickSteadyPart } from './steadyWave'

/** Looking further back would find steadier waves, but show old notes */
const SAMPLE_COUNT = 2048
const DRAWN_SAMPLE_COUNT = 1024
const SILENT_CHANNEL_OPACITY = 0.15
const FADE_PER_FRAME = 0.03
const CHANNEL_ZOOM = 1.6
const ZOOM_RECOVERY_PER_FRAME = 0.02
const GRID_GAP = 16
const COMBINED_COLOR = '#006aff'
/** Keeps neighboring channels far apart on the color wheel */
const HUE_STEP_DEGREES = 137.5

type Wave = {
  analyser: AnalyserNode
  color: string
  drawnSamples: Float32Array
  opacity: number
  silentOpacity: number
  zoom: number
  maxZoom: number
}
type Area = { x: number; y: number; width: number; height: number }

const display = document.getElementById('display')!
const canvas = document.createElement('canvas')
const ctx = canvas.getContext('2d')!
const samples = new Float32Array(SAMPLE_COUNT)

const createWave = (
  analyser: AnalyserNode,
  color: string,
  silentOpacity: number,
  maxZoom: number
): Wave => {
  analyser.fftSize = SAMPLE_COUNT
  return {
    analyser,
    color,
    drawnSamples: new Float32Array(DRAWN_SAMPLE_COUNT),
    opacity: silentOpacity,
    silentOpacity,
    zoom: maxZoom,
    maxZoom
  }
}

const createOutputWave = (output: AudioNode, color: string): Wave => {
  const analyser = output.context.createAnalyser()
  output.connect(analyser)
  return createWave(analyser, color, SILENT_CHANNEL_OPACITY, CHANNEL_ZOOM)
}

const channelColor = (channel: number): string =>
  `oklch(0.75 0.17 ${(channel * HUE_STEP_DEGREES) % 360})`

/** Shades of one color, so the drums look like one kit */
const drumColor = (index: number): string =>
  `oklch(${0.95 - index * 0.07} 0.05 85)`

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

const drawWave = (wave: Wave, { x, y, width, height }: Area) => {
  ctx.beginPath()
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.strokeStyle = wave.color
  ctx.globalAlpha = wave.opacity
  wave.drawnSamples.forEach((sample, i) => {
    ctx.lineTo(
      x + (i / DRAWN_SAMPLE_COUNT) * width,
      y + (0.5 + (sample * wave.zoom) / 2) * height
    )
  })
  ctx.stroke()
}

const drawTogether = (waves: Wave[]) => {
  const area = clearCanvas(1)
  for (const wave of waves) drawWave(wave, { x: 0, y: 0, ...area })
}

const drawGrid = (waves: Wave[]) => {
  const columns = Math.max(1, Math.ceil(Math.sqrt(waves.length)))
  const rows = Math.max(1, Math.ceil(waves.length / columns))
  const area = clearCanvas(columns / rows)
  const cellWidth = area.width / columns
  const cellHeight = area.height / rows

  waves.forEach((wave, i) => {
    const column = i % columns
    const row = Math.floor(i / columns)
    drawWave(wave, {
      x: column * cellWidth + GRID_GAP / 2,
      y: row * cellHeight + GRID_GAP / 2,
      width: cellWidth - GRID_GAP,
      height: cellHeight - GRID_GAP
    })
  })
}

export const initVisualizer = (player: MidiPlayer, analyser: AnalyserNode) => {
  const combinedWave = createWave(analyser, COMBINED_COLOR, 1, 1)
  const channelWaves = player.outputs.channels.map((output, channel) =>
    createOutputWave(output, channelColor(channel))
  )
  const drumWaves = new Map(
    DRUM_GROUPS.map((group, i) => [
      group,
      createOutputWave(player.outputs.drums[group], drumColor(i))
    ])
  )

  const usedWaves = (): Wave[] => {
    const { channels, drums } = player.usedOutputs()
    return [
      ...channels.map((channel) => channelWaves[channel]),
      ...drums.map((group) => drumWaves.get(group)!)
    ]
  }

  const view = createSavedChoice(
    'visualizer-view',
    '🌈',
    { combined: 'Combined', colors: 'Colors', grid: 'Grid' },
    'combined'
  )
  const motion = createSavedChoice(
    'visualizer-motion',
    '🌊',
    { flowing: 'Flowing', steady: 'Steady' },
    'flowing'
  )

  const draw = () => {
    const waves = view.current() === 'combined' ? [combinedWave] : usedWaves()
    const isGrid = view.current() === 'grid'

    for (const wave of waves) updateWave(wave, motion.current() === 'steady')
    canvas.classList.toggle('grid', isGrid)
    if (isGrid) drawGrid(waves)
    else drawTogether(waves)
    requestAnimationFrame(draw)
  }

  document
    .getElementById('volume-control')!
    .before(view.control, motion.control)
  display.append(canvas)
  draw()
}

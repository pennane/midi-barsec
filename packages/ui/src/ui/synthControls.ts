import { SynthConfig } from 'player'
import { ChoiceSetting, SliderSetting, SynthSetting } from '../synthSettings'
import { createRow } from './strategyControl/lib'

const SLIDER_STEPS = 1000

type SynthControl = {
  element: HTMLElement
  show: (synth: SynthConfig) => void
}

const idOf = (label: string): string =>
  `synth-${label.toLowerCase().replace(/ /g, '-')}`

/** Every step is as much longer, brighter or louder as the one before */
const createSliderControl = (
  { label, min, max, format, read, write }: SliderSetting,
  change: (edit: (synth: SynthConfig) => SynthConfig) => void
): SynthControl => {
  const toStep = (value: number) =>
    (Math.log(value / min) / Math.log(max / min)) * SLIDER_STEPS
  const toValue = (step: number) => min * (max / min) ** (step / SLIDER_STEPS)

  const slider = document.createElement('input')
  slider.type = 'range'
  slider.max = String(SLIDER_STEPS)
  const text = document.createElement('span')
  text.className = 'slider-value'

  slider.addEventListener('input', () => {
    text.textContent = format(toValue(Number(slider.value)))
  })
  slider.addEventListener('change', () => {
    const value = toValue(Number(slider.value))
    change((synth) => write(synth, value))
  })

  const row = createRow(idOf(label), label, slider)
  row.append(text)
  return {
    element: row,
    show: (synth) => {
      const value = read(synth)
      slider.disabled = value === null
      slider.value = String(value === null ? 0 : toStep(Math.max(value, min)))
      text.textContent = value === null ? '' : format(value)
    }
  }
}

const createChoiceControl = (
  { label, options, read, write }: ChoiceSetting,
  change: (edit: (synth: SynthConfig) => SynthConfig) => void
): SynthControl => {
  const select = document.createElement('select')
  select.append(...options.map((option) => new Option(option)))
  select.addEventListener('change', () => {
    const { value } = select
    change((synth) => write(synth, value))
  })
  return {
    element: createRow(idOf(label), label, select),
    show: (synth) => {
      select.value = read(synth)
    }
  }
}

export const createSynthControl = (
  setting: SynthSetting,
  change: (edit: (synth: SynthConfig) => SynthConfig) => void
): SynthControl =>
  setting.type === 'slider'
    ? createSliderControl(setting, change)
    : createChoiceControl(setting, change)

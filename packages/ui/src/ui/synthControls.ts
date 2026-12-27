import { SynthConfig } from 'player'
import { ChoiceSetting, Setting, SliderSetting } from '../synthSettings'
import { createRow } from './strategyControl/lib'

const SLIDER_STEPS = 1000

type ChangeSynth = (edit: (synth: SynthConfig) => SynthConfig) => void

export type SynthControl = {
  element: HTMLElement
  show: (synth: SynthConfig) => void
}

const idOf = (part: string, label: string): string =>
  `${part}-${label.toLowerCase().replace(/ /g, '-')}`

/** Growing: every step is as much longer, brighter or louder as the last */
const createScale = ({ scale, min, max }: SliderSetting<SynthConfig>) =>
  scale === 'even'
    ? {
        firstStep: min,
        lastStep: max,
        toStep: (value: number) => value,
        toValue: (step: number) => step
      }
    : {
        firstStep: 0,
        lastStep: SLIDER_STEPS,
        toStep: (value: number) =>
          (Math.log(Math.max(value, min) / min) / Math.log(max / min)) *
          SLIDER_STEPS,
        toValue: (step: number) => min * (max / min) ** (step / SLIDER_STEPS)
      }

const createSliderControl = (
  part: string,
  setting: SliderSetting<SynthConfig>,
  change: ChangeSynth
): SynthControl => {
  const { label, format, read, write } = setting
  const { firstStep, lastStep, toStep, toValue } = createScale(setting)

  const slider = document.createElement('input')
  slider.type = 'range'
  slider.min = String(firstStep)
  slider.max = String(lastStep)
  const text = document.createElement('span')
  text.className = 'slider-value'

  slider.addEventListener('input', () => {
    text.textContent = format(toValue(Number(slider.value)))
  })
  slider.addEventListener('change', () => {
    const value = toValue(Number(slider.value))
    change((synth) => write(synth, value))
  })

  const row = createRow(idOf(part, label), label, slider)
  row.append(text)
  return {
    element: row,
    show: (synth) => {
      const value = read(synth)
      slider.disabled = value === null
      slider.value = String(value === null ? firstStep : toStep(value))
      text.textContent = value === null ? '' : format(value)
    }
  }
}

const createChoiceControl = (
  part: string,
  { label, options, read, write }: ChoiceSetting<SynthConfig>,
  change: ChangeSynth
): SynthControl => {
  const select = document.createElement('select')
  select.append(...options.map((option) => new Option(option)))
  select.addEventListener('change', () => {
    const { value } = select
    change((synth) => write(synth, value))
  })
  return {
    element: createRow(idOf(part, label), label, select),
    show: (synth) => {
      select.value = read(synth)
    }
  }
}

export const createSynthControl = (
  /** Keeps the ids of rows with the same label apart */
  part: string,
  setting: Setting<SynthConfig>,
  change: ChangeSynth
): SynthControl =>
  setting.type === 'slider'
    ? createSliderControl(part, setting, change)
    : createChoiceControl(part, setting, change)

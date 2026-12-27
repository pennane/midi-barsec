import { SOUNDS, SynthConfig } from 'player'
import { expect, test } from 'vitest'
import { SYNTH_SETTINGS } from '../src/synthSettings'

const builtIn = Object.values(SOUNDS).flatMap(({ chiptune, rich }) => [
  chiptune.config,
  rich.config
])
const synths = [
  ...builtIn,
  ...builtIn.map((synth) => ({
    ...synth,
    waves: [...synth.waves, { shape: 'sine' as const, semitones: 7, level: 1 }]
  }))
]

/** Like dragging a slider, or picking an option */
const change = (synth: SynthConfig, label: string, value: number | string) => {
  const setting = SYNTH_SETTINGS.find((setting) => setting.label === label)!
  return setting.type === 'slider'
    ? setting.write(synth, value as number)
    : setting.write(synth, value as string)
}

test('every sound can be shown by the settings', () => {
  for (const synth of synths) {
    for (const setting of SYNTH_SETTINGS) {
      if (setting.type === 'choice') {
        expect(setting.options).toContain(setting.read(synth))
      } else {
        expect(setting.read(synth) ?? 0).toBeLessThanOrEqual(setting.max)
      }
    }
  }
})

test('what is written is read back, whatever the sound', () => {
  for (const synth of synths) {
    for (const setting of SYNTH_SETTINGS) {
      if (setting.type === 'choice') {
        for (const option of setting.options) {
          expect(setting.read(setting.write(synth, option))).toBe(option)
        }
      } else if (setting.read(synth) !== null) {
        const value = setting.max / 2
        expect(setting.read(setting.write(synth, value))).toBeCloseTo(value)
      }
    }
  }
})

test('brightness keeps how far a closing filter moves', () => {
  const closing = change(SOUNDS.square.chiptune.config, 'Filter', 'closing')
  const brighter = change(closing, 'Brightness', 6)
  expect(closing.filter).toMatchObject({ startHarmonic: 10, endHarmonic: 3 })
  expect(brighter.filter).toMatchObject({ startHarmonic: 20, endHarmonic: 6 })
})

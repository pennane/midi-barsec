import { SynthConfig } from 'player'
import { expect, test } from 'vitest'
import { SOUNDS } from '../src/builtInSounds'
import {
  addWave,
  extraWaveSettings,
  FIRST_WAVE_SETTINGS,
  isChanged,
  MAX_WAVES,
  removeWave,
  resetSetting,
  Setting,
  settingOfWave,
  SYNTH_SETTINGS
} from '../src/synthSettings'

const builtIn = Object.values(SOUNDS).flatMap(({ chiptune, rich }) => [
  chiptune.config,
  rich.config
])
const synths = [
  ...builtIn,
  ...builtIn.map((synth): SynthConfig => {
    const { attack, decay, sustain } = synth.envelope
    const envelope = { attack, decay, sustain }
    const [first] = synth.waves
    const own = { ...first, envelope: { type: 'own' as const, envelope } }
    return { ...addWave(synth), waves: [first, own] }
  })
]

const settingsOf = (synth: SynthConfig): Setting<SynthConfig>[] => [
  ...synth.waves.flatMap((wave, i) =>
    (i === 0
      ? FIRST_WAVE_SETTINGS
      : extraWaveSettings(wave, synth.envelope)
    ).map((setting) => settingOfWave(setting, i))
  ),
  ...SYNTH_SETTINGS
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
    expect(synth.waves.length).toBeLessThanOrEqual(MAX_WAVES)
    for (const setting of settingsOf(synth)) {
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
    for (const setting of settingsOf(synth)) {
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

test('waves can be added and removed without touching the others', () => {
  const synth = SOUNDS.square.chiptune.config
  const [square] = synth.waves
  const three = addWave(addWave(synth))
  const raised = settingOfWave(
    extraWaveSettings(three.waves[2], three.envelope).find(
      ({ label }) => label === 'Pitch'
    )!,
    2
  )
  if (raised.type !== 'slider') throw new Error('Pitch should be a slider')

  const { waves } = removeWave(raised.write(three, 7), 1)
  expect(waves).toHaveLength(2)
  expect(waves[0]).toBe(square)
  expect(waves[1].semitones).toBe(7)
})

test('fading at the end of its slider never fades', () => {
  const ringing = change(SOUNDS.square.chiptune.config, 'Fade', 2)
  expect(ringing.envelope.sustain).toMatchObject({ type: 'ring', seconds: 2 })
  expect(change(ringing, 'Fade', 20).envelope.sustain.type).toBe('hold')
})

test('resetting a changed row brings the whole sound back', () => {
  const rows = [
    ...FIRST_WAVE_SETTINGS.map((setting) => settingOfWave(setting, 0)),
    ...SYNTH_SETTINGS
  ]
  for (const original of builtIn) {
    for (const row of rows) {
      const changes =
        row.type === 'choice'
          ? row.options.map((option) => row.write(original, option))
          : row.read(original) === null
            ? []
            : [row.min, row.max / 2, row.max].map((value) =>
                row.write(original, value)
              )
      for (const changed of changes) {
        const reset = resetSetting(row, changed, original)
        const stillChanged = rows.filter((other) =>
          isChanged(other, reset, original)
        )
        expect(stillChanged.map(({ label }) => label)).toEqual([])
      }
    }
  }
})

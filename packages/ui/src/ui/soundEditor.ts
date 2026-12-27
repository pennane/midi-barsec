import { MidiPlayer, OwnSoundId, SynthConfig } from 'player'
import { OwnSounds } from '../ownSounds'
import {
  addWave,
  BASIC_SETTINGS,
  extraWaveSettings,
  FIRST_WAVE_SETTINGS,
  MAX_WAVES,
  MORE_SETTINGS,
  isChanged,
  removeWave,
  resetSetting,
  Setting,
  settingOfWave
} from '../synthSettings'
import { createRow } from './strategyControl/lib'
import { createSynthControl, SynthControl } from './synthControls'

export type SoundEditor = {
  /** `undo` runs if the sound is closed just as it was opened */
  open: (id: OwnSoundId, undo: () => void) => void
}

const panel = document.getElementById('sound-editor')!

const createButton = (text: string, act: () => void): HTMLButtonElement => {
  const button = document.createElement('button')
  button.textContent = text
  button.addEventListener('click', act)
  return button
}

const createGroup = (rows: readonly HTMLElement[]): HTMLElement => {
  const group = document.createElement('div')
  group.className = 'synth-group'
  group.append(...rows)
  return group
}

/** Changes when other rows are needed */
const rowsNeededBy = ({ waves }: SynthConfig): string =>
  waves.map(({ envelope }) => envelope.type).join()

const createNameRow = (
  name: string,
  rename: (name: string) => void
): HTMLElement => {
  const input = document.createElement('input')
  input.value = name
  input.autocomplete = 'off'
  input.addEventListener('input', () => {
    const newName = input.value.trim()
    if (newName) rename(newName)
  })
  // Keeps space from also controlling the player
  input.addEventListener('keydown', (event) => {
    if (event.code !== 'Escape') event.stopPropagation()
  })
  return createRow('own-sound-name', 'Name', input)
}

export function initSoundEditor(
  player: MidiPlayer,
  ownSounds: OwnSounds
): SoundEditor {
  let close = () => {}
  let showsMore = false

  const open = (id: OwnSoundId, undo: () => void) => {
    close()
    const sound = () => ownSounds.sounds.get(id)!
    const opened = sound()
    const rows = document.createElement('div')
    let controls: SynthControl[] = []

    const change = (edit: (synth: SynthConfig) => SynthConfig) => {
      const before = sound().synth
      const synth = edit(before)
      ownSounds.set(id, { ...sound(), synth })
      if (rowsNeededBy(synth) !== rowsNeededBy(before)) render()
      for (const control of controls) control.show(synth)
      if (!player.isPlaying()) player.playSample(synth)
    }

    const createControls = (
      part: string,
      settings: readonly Setting<SynthConfig>[]
    ): HTMLElement[] => {
      const added = settings.map((setting) =>
        createSynthControl(part, setting, change)
      )
      controls.push(...added)
      return added.map(({ element }) => element)
    }

    /** Each with a way back to what the sound started from */
    const createResettable = (
      part: string,
      settings: readonly Setting<SynthConfig>[]
    ): HTMLElement[] =>
      createControls(part, settings).map((row, i) => {
        const setting = settings[i]
        const reset = createButton('reset', () =>
          change((synth) => resetSetting(setting, synth, opened.original))
        )
        reset.className = 'reset'
        reset.ariaLabel = `Reset ${setting.label.toLowerCase()}`
        row.append(reset)
        controls.push({
          element: reset,
          show: (synth) => {
            const canReset = isChanged(setting, synth, opened.original)
            reset.classList.toggle('needless', !canReset)
          }
        })
        return row
      })

    const createExtraWave = (index: number): HTMLElement => {
      const { waves, envelope } = sound().synth
      const waveRows = createControls(
        `wave-${index + 1}`,
        extraWaveSettings(waves[index], envelope).map((setting) =>
          settingOfWave(setting, index)
        )
      )
      const remove = createButton('remove', () =>
        change((synth) => removeWave(synth, index))
      )
      remove.className = 'remove-wave'
      remove.ariaLabel = `Remove wave ${index + 1}`
      waveRows[0].append(remove)
      return createGroup(waveRows)
    }

    const createMoreGroups = (): HTMLElement[] => {
      const { waves } = sound().synth
      const add = createButton('add wave', () => change(addWave))
      add.disabled = waves.length >= MAX_WAVES
      return [
        createGroup(createResettable('synth', MORE_SETTINGS)),
        ...waves.slice(1).map((_, i) => createExtraWave(i + 1)),
        createGroup([add])
      ]
    }

    const render = () => {
      const focusedId = document.activeElement?.id
      controls = []
      const more = createButton(showsMore ? 'less' : 'more', () => {
        showsMore = !showsMore
        render()
      })
      more.id = 'synth-more'
      more.ariaExpanded = String(showsMore)

      const basic = [
        ...createResettable(
          'wave-1',
          FIRST_WAVE_SETTINGS.map((setting) => settingOfWave(setting, 0))
        ),
        ...createResettable('synth', BASIC_SETTINGS)
      ]
      rows.replaceChildren(
        createGroup(basic),
        createGroup([more]),
        ...(showsMore ? createMoreGroups() : [])
      )
      for (const control of controls) control.show(sound().synth)
      if (focusedId) document.getElementById(focusedId)?.focus()
    }

    close = () => {
      close = () => {}
      panel.classList.remove('open')
      const closed = ownSounds.sounds.get(id)
      if (closed?.name === opened.name && closed.synth === opened.synth) undo()
    }

    const resetAll = createButton('reset all', () =>
      change(() => opened.original)
    )

    const title = document.createElement('h2')
    title.textContent = 'Edit sound'
    const actions = document.createElement('div')
    actions.className = 'sound-actions'
    actions.append(
      createButton('done', () => close()),
      createButton('listen', () => player.playSample(sound().synth)),
      resetAll,
      createButton('remove', () => {
        ownSounds.remove(id)
        close()
      })
    )

    render()
    panel.replaceChildren(
      title,
      createNameRow(opened.name, (name) =>
        ownSounds.set(id, { ...sound(), name })
      ),
      rows,
      actions
    )
    panel.scrollTop = 0
    panel.classList.add('open')
  }

  document.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') close()
  })
  // Both lie in the same place
  document
    .getElementById('settings-toggle')!
    .addEventListener('click', () => close())

  return { open }
}

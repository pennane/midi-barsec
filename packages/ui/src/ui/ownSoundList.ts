import {
  isSoundName,
  MidiPlayer,
  OwnSoundId,
  SOUNDS,
  SynthConfig
} from 'player'
import { OwnSounds } from '../ownSounds'
import {
  addWave,
  extraWaveSettings,
  FIRST_WAVE_SETTINGS,
  MAX_WAVES,
  removeWave,
  settingOfWave,
  SYNTH_SETTINGS
} from '../synthSettings'
import { createStartingPoints } from './soundMenu'
import { createRow } from './strategyControl/lib'
import { createSynthControl, SynthControl } from './synthControls'

const section = document.getElementById('own-sounds')!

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
const shapeOfEditor = ({ waves }: SynthConfig): string =>
  waves.map(({ envelope }) => envelope.type).join()

const createNameInput = (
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

export function initOwnSoundList(
  player: MidiPlayer,
  ownSounds: OwnSounds
): void {
  let openId: OwnSoundId | null = null
  const list = document.createElement('div')

  const open = (id: OwnSoundId | null) => {
    openId = id
    render()
  }

  const createEditor = (id: OwnSoundId, nameButton: HTMLElement) => {
    const sound = () => ownSounds.sounds.get(id)!
    const synthRows = document.createElement('div')
    let controls: SynthControl[] = []

    const change = (edit: (synth: SynthConfig) => SynthConfig) => {
      const before = sound().synth
      const synth = edit(before)
      ownSounds.set(id, { ...sound(), synth })
      if (shapeOfEditor(synth) !== shapeOfEditor(before)) renderSynth()
      for (const control of controls) control.show(synth)
      if (!player.isPlaying()) player.playSample(synth)
    }

    const createWaveRows = (index: number): HTMLElement[] => {
      const { waves, envelope } = sound().synth
      const settings =
        index === 0
          ? FIRST_WAVE_SETTINGS
          : extraWaveSettings(waves[index], envelope)
      const waveControls = settings.map((setting) =>
        createSynthControl(
          `wave-${index + 1}`,
          settingOfWave(setting, index),
          change
        )
      )
      controls.push(...waveControls)
      const rows = waveControls.map(({ element }) => element)

      if (index > 0) {
        const remove = createButton('remove', () =>
          change((synth) => removeWave(synth, index))
        )
        remove.className = 'remove-wave'
        remove.ariaLabel = `Remove wave ${index + 1}`
        rows[0].append(remove)
      }
      return rows
    }

    const renderSynth = () => {
      const focusedId = document.activeElement?.id
      controls = []
      const { waves } = sound().synth
      const waveGroups = waves.map((_, i) => createGroup(createWaveRows(i)))
      const add = createButton('add wave', () => change(addWave))
      add.disabled = waves.length === MAX_WAVES

      const common = SYNTH_SETTINGS.map((setting) =>
        createSynthControl('synth', setting, change)
      )
      controls.push(...common)
      synthRows.replaceChildren(
        ...waveGroups,
        createGroup([add]),
        createGroup(common.map(({ element }) => element))
      )
      if (focusedId) document.getElementById(focusedId)?.focus()
    }
    renderSynth()
    for (const control of controls) control.show(sound().synth)

    const actions = document.createElement('div')
    actions.className = 'own-sound-actions'
    actions.append(
      createButton('listen', () => player.playSample(sound().synth)),
      createButton('copy', () =>
        open(ownSounds.add(sound().name, sound().synth))
      ),
      createButton('remove', () => {
        ownSounds.remove(id)
        open(null)
      })
    )

    const editor = document.createElement('div')
    editor.append(
      createNameInput(sound().name, (name) => {
        ownSounds.set(id, { ...sound(), name })
        nameButton.textContent = name
      }),
      synthRows,
      actions
    )
    return editor
  }

  const render = () =>
    list.replaceChildren(
      ...[...ownSounds.sounds].flatMap(([id, { name }]) => {
        const isOpen = id === openId
        const button = createButton(name, () => open(isOpen ? null : id))
        button.className = 'own-sound'
        button.ariaExpanded = String(isOpen)
        return isOpen ? [button, createEditor(id, button)] : [button]
      })
    )

  const startFrom = document.createElement('select')
  const placeholder = new Option('pick a sound', '')
  startFrom.append(placeholder, ...createStartingPoints())
  startFrom.addEventListener('change', () => {
    const [style, ...words] = startFrom.value.split(' ')
    const name = words.join(' ')
    startFrom.value = ''
    if (!isSoundName(name)) return
    const { config } = SOUNDS[name][style === 'rich' ? 'rich' : 'chiptune']
    open(ownSounds.add(`my ${name}`, config))
  })

  section.append(createRow('own-sound-start', 'New from', startFrom), list)
  render()
}

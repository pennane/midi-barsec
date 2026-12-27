import {
  isSoundName,
  MidiPlayer,
  OwnSoundId,
  SOUNDS,
  SynthConfig
} from 'player'
import { OwnSounds } from '../ownSounds'
import { SYNTH_SETTINGS } from '../synthSettings'
import { createStartingPoints } from './soundMenu'
import { createRow } from './strategyControl/lib'
import { createSynthControl } from './synthControls'

const section = document.getElementById('own-sounds')!

const createButton = (text: string, act: () => void): HTMLButtonElement => {
  const button = document.createElement('button')
  button.textContent = text
  button.addEventListener('click', act)
  return button
}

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
    const show = () => {
      for (const control of controls) control.show(sound().synth)
    }

    const change = (edit: (synth: SynthConfig) => SynthConfig) => {
      ownSounds.set(id, { ...sound(), synth: edit(sound().synth) })
      show()
      if (!player.isPlaying()) player.playSample(sound().synth)
    }
    const controls = SYNTH_SETTINGS.map((setting) =>
      createSynthControl(setting, change)
    )
    show()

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
      ...controls.map(({ element }) => element),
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

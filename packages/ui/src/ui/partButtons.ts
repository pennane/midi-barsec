import {
  isOwnSoundId,
  isSoundName,
  MidiPlayer,
  outputOf,
  Part,
  songSoundOf,
  soundOf,
  synthConfigOf,
  UsedChannel,
  UsedOutputs
} from 'player'
import { OwnSounds } from '../ownSounds'
import { Playlist } from '../playlist'
import { layOutGrid } from './gridLayout'
import { heardAfterClick } from './heardParts'
import { channelName, DRUM_NAMES } from './partNames'
import { SoundEditor } from './soundEditor'
import { createSoundOptions, soundName } from './soundMenu'

const SAME_AS_SONG = ''
const EDIT = 'edit'
const MAX_VOLUME_PERCENT = 150

const asPercentage = (share: number): string => `${share * 100}%`

/** The name of a channel, which opens a menu for changing its sound */
const createSoundPicker = (
  player: MidiPlayer,
  playlist: Playlist,
  ownSounds: OwnSounds,
  soundEditor: SoundEditor,
  used: UsedChannel
) => {
  const name = document.createElement('span')
  const select = document.createElement('select')
  select.ariaLabel = `Instrument of channel ${used.channel + 1}`

  const label = document.createElement('label')
  label.className = 'part-name'
  label.append(name, select)
  label.addEventListener('click', (event) => event.stopPropagation()) // would pause the song

  /** Built-in sounds are copied first, only for this channel */
  const editSound = async () => {
    const strategies = player.currentStrategies()
    const sound = soundOf(strategies, used.channel)
    if (isOwnSoundId(sound)) {
      soundEditor.open(sound, () => {})
      return
    }

    const synth = synthConfigOf(strategies, used)
    if (!synth) return
    const song = playlist.current
    const picked = strategies.channelSounds[used.channel]
    const id = ownSounds.add(`my ${name.textContent}`, synth)
    await playlist.pickSound(used.channel, id)
    soundEditor.open(id, () => {
      if (playlist.current === song) {
        void playlist.pickSound(used.channel, picked)
      }
      ownSounds.remove(id)
    })
  }

  select.addEventListener('change', () => {
    const { value } = select
    if (value === EDIT) {
      update()
      void editSound()
      return
    }
    const sound =
      isSoundName(value) || isOwnSoundId(value) || value === 'as written'
        ? value
        : undefined
    void playlist.pickSound(used.channel, sound)
  })

  const update = () => {
    const strategies = player.currentStrategies()
    const songSound = songSoundOf(strategies)
    const writtenName = channelName(used)
    const sound = soundOf(strategies, used.channel)
    name.textContent =
      sound === 'as written' ? writtenName : soundName(strategies, sound)

    const asWritten = `as written (${writtenName})`
    const edit = new Option('edit this sound…', EDIT)
    edit.disabled = synthConfigOf(strategies, used) === null
    select.replaceChildren(
      edit,
      ...(songSound === 'as written'
        ? [new Option(asWritten, SAME_AS_SONG)]
        : [
            new Option(
              `same as the song (${soundName(strategies, songSound)})`,
              SAME_AS_SONG
            ),
            new Option(asWritten, 'as written')
          ]),
      ...createSoundOptions(strategies)
    )
    select.value = strategies.channelSounds[used.channel] ?? SAME_AS_SONG
    if (select.selectedIndex === -1) select.value = SAME_AS_SONG
  }

  return { label, update }
}

const createDrumName = (name: string): HTMLElement => {
  const label = document.createElement('span')
  label.className = 'part-name'
  label.textContent = name
  return label
}

const createVolumeSlider = (
  player: MidiPlayer,
  playlist: Playlist,
  part: Part
) => {
  const output = outputOf(player.outputs, part)
  const slider = document.createElement('input')
  slider.type = 'range'
  slider.max = String(MAX_VOLUME_PERCENT)
  slider.step = '5'
  slider.value = String(Math.round(player.volumeOf(output) * 100))

  const percentage = document.createElement('span')
  const showPercentage = () => {
    percentage.textContent = `${slider.value}%`
  }
  showPercentage()

  slider.addEventListener('input', () => {
    player.setVolume(output, Number(slider.value) / 100)
    showPercentage()
  })
  slider.addEventListener('change', () => {
    void playlist.saveVolume(part, player.volumeOf(output))
  })

  const element = document.createElement('div')
  element.className = 'part-volume'
  element.append(slider, percentage)
  element.addEventListener('click', (event) => event.stopPropagation()) // would pause the song
  return { element, slider }
}

/** Lie on top of the drawn grid, one for each square */
export const createPartButtons = (
  player: MidiPlayer,
  playlist: Playlist,
  ownSounds: OwnSounds,
  soundEditor: SoundEditor
) => {
  const element = document.createElement('div')
  element.id = 'parts'
  let updateNames = () => {}

  const showOutputs = ({ channels, drums }: UsedOutputs) => {
    const pickers = channels.map((used) =>
      createSoundPicker(player, playlist, ownSounds, soundEditor, used)
    )
    const names = [
      ...pickers.map(({ label }) => label),
      ...drums.map((group) => createDrumName(DRUM_NAMES[group]))
    ]
    const usedParts: Part[] = [
      ...channels.map(({ channel }) => channel),
      ...drums
    ]
    const outputs = usedParts.map((part) => outputOf(player.outputs, part))
    const volumes = usedParts.map((part) =>
      createVolumeSlider(player, playlist, part)
    )
    const buttons = outputs.map(() => document.createElement('button'))
    const layout = layOutGrid(channels.length, drums.length)

    const parts = layout.cells.map(({ x, y, width, height }, i) => {
      const part = document.createElement('div')
      part.className = 'part'
      part.style.left = asPercentage(x / layout.width)
      part.style.top = asPercentage(y / layout.height)
      part.style.width = asPercentage(width / layout.width)
      part.style.height = asPercentage(height / layout.height)
      part.append(buttons[i], names[i], volumes[i].element)
      return part
    })

    const showHeard = () =>
      buttons.forEach((button, i) => {
        button.ariaPressed = String(player.isHeard(outputs[i]))
      })

    buttons.forEach((button, i) =>
      button.addEventListener('click', (event) => {
        event.stopPropagation() // would pause the song

        const heard = heardAfterClick(
          outputs,
          outputs.filter((output) => player.isHeard(output)),
          outputs[i],
          event.metaKey || event.ctrlKey
        )
        for (const output of outputs) {
          player.setHeard(output, heard.includes(output))
        }
        showHeard()
      })
    )

    updateNames = () => {
      for (const { update } of pickers) update()
      buttons.forEach((button, i) => {
        const name = names[i].firstChild?.textContent
        button.ariaLabel = `Listen to ${name}`
        volumes[i].slider.ariaLabel = `Volume of ${name}`
      })
    }

    showHeard()
    updateNames()
    element.replaceChildren(...parts)
  }

  return { element, showOutputs, updateNames: () => updateNames() }
}

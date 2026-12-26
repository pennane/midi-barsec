import {
  isSoundName,
  MidiPlayer,
  Output,
  soundOf,
  SOUNDS,
  UsedChannel,
  UsedOutputs
} from 'player'
import { Playlist } from '../playlist'
import { layOutGrid } from './gridLayout'
import { heardAfterClick } from './heardParts'
import { channelName, DRUM_NAMES } from './partNames'

const SAME_AS_SONG = ''

const asPercentage = (share: number): string => `${share * 100}%`

/** The name of a channel, which opens a menu for changing its sound */
const createSoundPicker = (
  player: MidiPlayer,
  playlist: Playlist,
  used: UsedChannel
) => {
  const name = document.createElement('span')
  const select = document.createElement('select')
  select.ariaLabel = `Instrument of channel ${used.channel + 1}`

  const label = document.createElement('label')
  label.className = 'part-name'
  label.append(name, select)
  label.addEventListener('click', (event) => event.stopPropagation()) // would pause the song

  select.addEventListener('change', () => {
    const { value } = select
    const sound = isSoundName(value) || value === 'as written' ? value : undefined
    void playlist.pickSound(used.channel, sound)
  })

  const update = () => {
    const strategies = player.currentStrategies()
    const { playAs, channelSounds } = strategies
    const writtenName = channelName(used)
    const sound = soundOf(strategies, used.channel)
    name.textContent = sound === 'as written' ? writtenName : sound

    const asWritten = `as written (${writtenName})`
    select.replaceChildren(
      ...(playAs === 'as written'
        ? [new Option(asWritten, SAME_AS_SONG)]
        : [
            new Option(`same as the song (${playAs})`, SAME_AS_SONG),
            new Option(asWritten, 'as written')
          ]),
      ...Object.keys(SOUNDS).map((sound) => new Option(sound))
    )
    select.value = channelSounds[used.channel] ?? SAME_AS_SONG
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

/** Lie on top of the drawn grid, one for each square */
export const createPartButtons = (player: MidiPlayer, playlist: Playlist) => {
  const element = document.createElement('div')
  element.id = 'parts'
  let updateNames = () => {}

  const showOutputs = ({ channels, drums }: UsedOutputs) => {
    const pickers = channels.map((used) =>
      createSoundPicker(player, playlist, used)
    )
    const names = [
      ...pickers.map(({ label }) => label),
      ...drums.map((group) => createDrumName(DRUM_NAMES[group]))
    ]
    const outputs: Output[] = [
      ...channels.map(({ channel }) => player.outputs.channels[channel]),
      ...drums.map((group) => player.outputs.drums[group])
    ]
    const buttons = outputs.map(() => document.createElement('button'))
    const layout = layOutGrid(channels.length, drums.length)

    const parts = layout.cells.map(({ x, y, width, height }, i) => {
      const part = document.createElement('div')
      part.className = 'part'
      part.style.left = asPercentage(x / layout.width)
      part.style.top = asPercentage(y / layout.height)
      part.style.width = asPercentage(width / layout.width)
      part.style.height = asPercentage(height / layout.height)
      part.append(buttons[i], names[i])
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
        button.ariaLabel = `Listen to ${names[i].firstChild?.textContent}`
      })
    }

    showHeard()
    updateNames()
    element.replaceChildren(...parts)
  }

  return { element, showOutputs, updateNames: () => updateNames() }
}

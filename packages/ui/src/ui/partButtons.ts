import { MidiPlayer, Output, SoundName, UsedOutputs } from 'player'
import { layOutGrid } from './gridLayout'
import { heardAfterClick } from './heardParts'
import { channelName, DRUM_NAMES } from './partNames'

type Part = { name: string; output: Output }

const asPercentage = (share: number): string => `${share * 100}%`

/** Lie on top of the drawn grid, one for each square */
export const createPartButtons = (player: MidiPlayer) => {
  const element = document.createElement('div')
  element.id = 'parts'

  const showOutputs = (
    { channels, drums }: UsedOutputs,
    playAs?: SoundName
  ) => {
    const { outputs } = player
    const parts: Part[] = [
      ...channels.map((used) => ({
        name: playAs ?? channelName(used),
        output: outputs.channels[used.channel]
      })),
      ...drums.map((group) => ({
        name: DRUM_NAMES[group],
        output: outputs.drums[group]
      }))
    ]
    const layout = layOutGrid(channels.length, drums.length)

    const buttons = parts.map(({ name }, i) => {
      const { x, y, width, height } = layout.cells[i]
      const label = document.createElement('span')
      label.textContent = name

      const button = document.createElement('button')
      button.append(label)
      button.style.left = asPercentage(x / layout.width)
      button.style.top = asPercentage(y / layout.height)
      button.style.width = asPercentage(width / layout.width)
      button.style.height = asPercentage(height / layout.height)
      return button
    })

    const showHeard = () =>
      buttons.forEach((button, i) => {
        button.ariaPressed = String(player.isHeard(parts[i].output))
      })

    buttons.forEach((button, i) =>
      button.addEventListener('click', (event) => {
        event.stopPropagation() // would pause the song

        const heard = heardAfterClick(
          parts,
          parts.filter(({ output }) => player.isHeard(output)),
          parts[i],
          event.metaKey || event.ctrlKey
        )
        for (const part of parts) {
          player.setHeard(part.output, heard.includes(part))
        }
        showHeard()
      })
    )

    showHeard()
    element.replaceChildren(...buttons)
  }

  return { element, showOutputs }
}

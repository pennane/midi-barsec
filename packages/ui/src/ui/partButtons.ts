import { MidiPlayer, UsedOutputs } from 'player'
import { layOutGrid } from './gridLayout'
import { heardAfterClick } from './heardParts'

const asPercentage = (share: number): string => `${share * 100}%`

/** Lie on top of the drawn grid, one for each square */
export const createPartButtons = (player: MidiPlayer) => {
  const element = document.createElement('div')
  element.id = 'parts'

  const showOutputs = ({ channels, drums }: UsedOutputs) => {
    const { outputs } = player
    const parts = [
      ...channels.map((channel) => outputs.channels[channel]),
      ...drums.map((group) => outputs.drums[group])
    ]
    const layout = layOutGrid(channels.length, drums.length)

    const buttons = parts.map((_, i) => {
      const { x, y, width, height } = layout.cells[i]
      const button = document.createElement('button')
      button.style.left = asPercentage(x / layout.width)
      button.style.top = asPercentage(y / layout.height)
      button.style.width = asPercentage(width / layout.width)
      button.style.height = asPercentage(height / layout.height)
      return button
    })

    const showHeard = () =>
      buttons.forEach((button, i) => {
        button.ariaPressed = String(player.isHeard(parts[i]))
      })

    buttons.forEach((button, i) =>
      button.addEventListener('click', (event) => {
        event.stopPropagation() // would pause the song

        const heard = heardAfterClick(
          parts,
          parts.filter((part) => player.isHeard(part)),
          parts[i],
          event.metaKey || event.ctrlKey
        )
        for (const part of parts) {
          player.setHeard(part, heard.includes(part))
        }
        showHeard()
      })
    )

    showHeard()
    element.replaceChildren(...buttons)
  }

  return { element, showOutputs }
}

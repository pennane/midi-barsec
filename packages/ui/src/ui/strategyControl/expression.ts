import { ControllerGroup, MidiPlayer } from 'player'
import { createSavedControl } from '../savedChoice'
import { createButtonGroup, createOption } from './lib'

type Follow = 'enabled' | 'disabled'

const CUSTOM_ROWS: Record<ControllerGroup, { label: string; off: string }> = {
  mix: { label: 'Mix', off: 'flat' },
  pedal: { label: 'Pedal', off: 'off' },
  vibrato: { label: 'Vibrato', off: 'off' }
}

/** One choice for everything, or a row for each when it is custom */
export const createExpressionControls = (player: MidiPlayer): HTMLElement[] => {
  const custom: Record<ControllerGroup, Follow> = {
    mix: 'enabled',
    pedal: 'enabled',
    vibrato: 'enabled'
  }
  let expression = 'as written'

  const apply = () => {
    const follow = (group: ControllerGroup): { type: Follow } => {
      if (expression === 'custom') return { type: custom[group] }
      return { type: expression === 'flat' ? 'disabled' : 'enabled' }
    }
    player.updateStrategies({
      mix: follow('mix'),
      pedal: follow('pedal'),
      vibrato: follow('vibrato')
    })
    for (const row of rows) row.hidden = expression !== 'custom'
  }

  const createCustomRow = (group: ControllerGroup): HTMLElement => {
    const { label, off } = CUSTOM_ROWS[group]
    const options = [
      createOption('enabled', 'as written'),
      createOption('disabled', off)
    ]
    const row = createSavedControl(
      createButtonGroup,
      `${group}-strategy`,
      { label, options },
      custom[group],
      (value) => {
        custom[group] = value as Follow
        if (expression === 'custom') apply()
      }
    )
    row.classList.add('nested')
    return row
  }
  const rows = [
    createCustomRow('mix'),
    createCustomRow('pedal'),
    createCustomRow('vibrato')
  ]

  const options = ['as written', 'flat', 'custom'].map((name) =>
    createOption(name, name)
  )
  const main = createSavedControl(
    createButtonGroup,
    'expression',
    { label: 'Expression', options },
    expression,
    (value) => {
      expression = value
      apply()
    }
  )
  apply()

  return [main, ...rows]
}

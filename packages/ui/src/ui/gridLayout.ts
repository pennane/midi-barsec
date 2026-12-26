export type Area = { x: number; y: number; width: number; height: number }

/** Compared to the instruments */
const DRUM_ROW_HEIGHT = 0.6

/** Instruments first and then drums, measured in instrument squares */
export const layOutGrid = (instrumentCount: number, drumCount: number) => {
  const columns = Math.max(1, Math.ceil(Math.sqrt(instrumentCount)))
  const rows = Math.max(1, Math.ceil(instrumentCount / columns))
  const drumWidth = Math.min(1, columns / drumCount)

  const instruments = Array.from({ length: instrumentCount }, (_, i): Area => {
    const row = Math.floor(i / columns)
    const countInRow = Math.min(columns, instrumentCount - row * columns)
    const x = (columns - countInRow) / 2 + (i % columns)
    return { x, y: row, width: 1, height: 1 }
  })
  const drums = Array.from({ length: drumCount }, (_, i): Area => ({
    x: (columns - drumCount * drumWidth) / 2 + i * drumWidth,
    y: rows,
    width: drumWidth,
    height: DRUM_ROW_HEIGHT
  }))

  return {
    width: columns,
    height: rows + (drumCount > 0 ? DRUM_ROW_HEIGHT : 0),
    cells: [...instruments, ...drums]
  }
}

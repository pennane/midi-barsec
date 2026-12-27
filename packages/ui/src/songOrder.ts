import type { Song } from './songStorage'
import { SongTitle } from './songTitle'

type SortableSong = SongTitle & Pick<Song, 'addedAtMs' | 'details'>
type SortValue = string | number | null

const SORT_VALUES = {
  title: (song) => song.title,
  artist: (song) => song.artist,
  added: (song) => song.addedAtMs,
  channels: (song) => song.details.channelCount,
  time: (song) => song.details.durationSeconds
} satisfies Record<string, (song: SortableSong) => SortValue>

type SortKey = keyof typeof SORT_VALUES
type Direction = 'ascending' | 'descending'
export type SongOrder = { by: SortKey; direction: Direction }

const COLUMN_KEYS = {
  title: ['title', 'artist'],
  channels: ['channels'],
  time: ['time']
} as const satisfies Record<string, readonly SortKey[]>

export type Column = keyof typeof COLUMN_KEYS
export const COLUMNS = Object.keys(COLUMN_KEYS) as Column[]

export const DEFAULT_ORDER: SongOrder = { by: 'added', direction: 'ascending' }

export const isSortedBy = (order: SongOrder, column: Column): boolean =>
  COLUMN_KEYS[column].some((key) => key === order.by)

/** The songs with the most channels are the interesting ones */
const directionsOf = (by: SortKey): Direction[] =>
  by === 'channels'
    ? ['descending', 'ascending']
    : ['ascending', 'descending']

/** Goes through the column's keys in both directions, then to the default */
export function nextOrder(order: SongOrder, column: Column): SongOrder {
  const steps = COLUMN_KEYS[column].flatMap((by): SongOrder[] =>
    directionsOf(by).map((direction) => ({ by, direction }))
  )
  const current = steps.findIndex(
    ({ by, direction }) => by === order.by && direction === order.direction
  )
  return steps[current + 1] ?? DEFAULT_ORDER
}

export const parseOrder = (saved: string | null): SongOrder => {
  const [savedBy, savedDirection] = saved?.split(' ') ?? []
  const keys: SortKey[] = COLUMNS.flatMap((column) => COLUMN_KEYS[column])
  const by = keys.find((key) => key === savedBy)
  if (!by) return DEFAULT_ORDER

  const isDescending = savedDirection === 'descending'
  return { by, direction: isDescending ? 'descending' : 'ascending' }
}

export const formatOrder = ({ by, direction }: SongOrder): string =>
  `${by} ${direction}`

const compareKnown = (a: string | number, b: string | number): number =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), undefined, { sensitivity: 'base' })

/** Unknown values come last in both directions */
const compareValues = (
  a: SortValue,
  b: SortValue,
  direction: Direction
): number => {
  if (a === null || b === null) return Number(a === null) - Number(b === null)
  return direction === 'ascending' ? compareKnown(a, b) : compareKnown(b, a)
}

const compareInAlbumOrder = (a: SongTitle, b: SongTitle): number =>
  compareValues(a.artist, b.artist, 'ascending') ||
  compareValues(a.year, b.year, 'ascending') ||
  compareValues(a.trackNumber, b.trackNumber, 'ascending') ||
  compareValues(a.title, b.title, 'ascending')

export function sortSongs<T extends SortableSong>(
  songs: readonly T[],
  { by, direction }: SongOrder
): T[] {
  const valueOf: (song: SortableSong) => SortValue = SORT_VALUES[by]
  return [...songs].sort(
    (a, b) =>
      compareValues(valueOf(a), valueOf(b), direction) ||
      compareInAlbumOrder(a, b)
  )
}

/** Every word has to be found, in any order */
export function matchesSearch(song: SongTitle, search: string): boolean {
  const text = [song.title, song.artist, song.year].join(' ').toLowerCase()
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word))
}

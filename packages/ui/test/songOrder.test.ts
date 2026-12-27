import { expect, test } from 'vitest'
import {
  DEFAULT_ORDER,
  matchesSearch,
  nextOrder,
  SongOrder,
  sortSongs
} from '../src/songOrder'
import { readFileName } from '../src/songTitle'

const songFrom = (fileName: string) => ({
  ...readFileName(fileName),
  addedAtMs: 0,
  details: { durationSeconds: 0, channelCount: 1, initialBpm: 120 }
})

const SONGS = [
  'doom.mid',
  '08-muse_2003-hysteria.mid',
  '01-tool_1993-intolerance.mid',
  '01-muse_2018-algorithm.mid',
  '01-muse_2003-intro.mid'
].map(songFrom)

const titlesSorted = (order: SongOrder) =>
  sortSongs(SONGS, order).map(({ title }) => title)

test('sorting by artist keeps albums in track order in both directions', () => {
  expect(titlesSorted({ by: 'artist', direction: 'ascending' })).toEqual([
    ...['intro', 'hysteria', 'algorithm'],
    'intolerance',
    'doom'
  ])
  expect(titlesSorted({ by: 'artist', direction: 'descending' })).toEqual([
    'intolerance',
    ...['intro', 'hysteria', 'algorithm'],
    'doom'
  ])
})

test('the third click on a heading goes back to the order added', () => {
  const first = nextOrder(DEFAULT_ORDER, 'time')
  const second = nextOrder(first, 'time')

  expect(first).toEqual({ by: 'time', direction: 'ascending' })
  expect(second).toEqual({ by: 'time', direction: 'descending' })
  expect(nextOrder(second, 'time')).toEqual(DEFAULT_ORDER)
})

test('sorting by channels starts from the most', () => {
  expect(nextOrder(DEFAULT_ORDER, 'channels')).toEqual({
    by: 'channels',
    direction: 'descending'
  })
})

test('search finds songs by words from any of title, artist and year', () => {
  const find = (search: string) =>
    SONGS.filter((song) => matchesSearch(song, search)).map((s) => s.title)

  expect(find('2003 MUSE')).toEqual(['hysteria', 'intro'])
  expect(find('int')).toEqual(['intolerance', 'intro'])
})

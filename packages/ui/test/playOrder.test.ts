import { expect, test } from 'vitest'
import { moveAfter, neighborOf, shuffleFrom } from '../src/playOrder'

const songs = ['a', 'b', 'c', 'd']

test('a shuffle starts from the current song and plays every song once', () => {
  const shuffled = shuffleFrom('c', songs)

  expect(shuffled[0]).toBe('c')
  expect([...shuffled].sort()).toEqual(songs)
})

test('a song picked during a shuffle comes next, and the rest still follow', () => {
  expect(moveAfter(songs, 'b', 'd')).toEqual(['a', 'b', 'd', 'c'])
  expect(moveAfter(songs, 'c', 'a')).toEqual(['b', 'c', 'a', 'd'])
  expect(moveAfter(songs, 'b', 'b')).toEqual(songs)
})

test('only repeating all songs continues past the ends of the list', () => {
  expect(neighborOf(songs, 'd', 1, 'off')).toBeUndefined()
  expect(neighborOf(songs, 'd', 1, 'one')).toBeUndefined()
  expect(neighborOf(songs, 'd', 1, 'all')).toBe('a')
  expect(neighborOf(songs, 'a', -1, 'all')).toBe('d')
})

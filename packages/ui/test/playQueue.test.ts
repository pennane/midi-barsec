import { expect, test } from 'vitest'
import {
  addToQueue,
  createQueue,
  moveTo,
  removeFromQueue,
  songsToCome
} from '../src/playQueue'

const queue = createQueue(['a', 'b', 'c', 'd'], 'a', [])
const withTwoByHand = addToQueue(addToQueue(queue, 'a', 'd'), 'a', 'x')

test('songs queued by hand play next, in the order they were queued', () => {
  expect(withTwoByHand.songs).toEqual(['a', 'd', 'x', 'b', 'c'])
})

test('playing something else keeps the songs queued by hand', () => {
  const { queuedByHand } = withTwoByHand
  const other = createQueue(['m', 'n', 'o'], 'n', queuedByHand)
  expect(other.songs).toEqual(['m', 'n', 'd', 'x', 'o'])
})

test('songs queued later wait only for the ones still to come', () => {
  const next = moveTo(withTwoByHand, 'd')
  expect(addToQueue(next, 'd', 'c').songs).toEqual(['a', 'd', 'x', 'c', 'b'])
})

test('a removed song is not brought back by queueing another', () => {
  const removed = removeFromQueue(withTwoByHand, 'd')
  expect(addToQueue(removed, 'a', 'c').songs).toEqual(['a', 'x', 'c', 'b'])
})

test('songs already played come again only when repeating', () => {
  expect(songsToCome(queue, 'c', 'off')).toEqual(['c', 'd'])
  expect(songsToCome(queue, 'c', 'all')).toEqual(['c', 'd', 'a', 'b'])
})

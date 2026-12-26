import { expect, test } from 'vitest'
import { heardAfterClick } from '../src/ui/heardParts'

const all = ['bass', 'guitar', 'kick']
const click = (heard: string[], part: string) =>
  heardAfterClick(all, heard, part, false)
const cmdClick = (heard: string[], part: string) =>
  heardAfterClick(all, heard, part, true)

test('a click picks only that part, and a second click brings all back', () => {
  expect(click(all, 'bass')).toEqual(['bass'])
  expect(click(['bass'], 'guitar')).toEqual(['guitar'])
  expect(click(['bass', 'guitar'], 'guitar')).toEqual(['guitar'])
  expect(click(['bass'], 'bass')).toEqual(all)
})

test('a cmd-click flips one part, but never leaves silence', () => {
  expect(cmdClick(all, 'bass')).toEqual(['guitar', 'kick'])
  expect(cmdClick(['bass'], 'guitar')).toEqual(['bass', 'guitar'])
  expect(cmdClick(['bass'], 'bass')).toEqual(all)
})

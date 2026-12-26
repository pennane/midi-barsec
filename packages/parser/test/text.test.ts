import { expect, test } from 'vitest'
import { Util } from '../src'

const decode = (...bytes: number[]) =>
  Util.decodeText(new DataView(new Uint8Array(bytes).buffer))

test('text is readable in both old and new files', () => {
  expect(decode(0x4d, 0xe4, 0x6e)).toBe('Män') // windows-1252
  expect(decode(0x4d, 0xc3, 0xa4, 0x6e)).toBe('Män') // UTF-8
})

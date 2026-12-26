import { Util } from 'parser'
import { Channel } from '../models'

/** How much the channel's bend changes the frequency of its notes */
export const bendMultiplier = ({
  pitchBend,
  pitchBendRange: { semitones, cents }
}: Channel): number =>
  Util.pitchBendToMultiplier(pitchBend, semitones + cents / 100)

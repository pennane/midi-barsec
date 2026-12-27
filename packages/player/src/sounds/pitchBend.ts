import { Util } from 'parser'
import { SoundChannel } from '../models'

/** How much the channel's bend changes the frequency of its notes */
export const bendMultiplier = ({
  pitchBend,
  pitchBendRange: { semitones, cents }
}: SoundChannel): number =>
  Util.pitchBendToMultiplier(pitchBend, semitones + cents / 100)

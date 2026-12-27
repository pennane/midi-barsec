import {
  createSound,
  MidiPlayer,
  Sound,
  SynthConfig,
  UsedChannel,
  writtenSoundOf
} from 'player'
import { SoundName, SOUNDS } from './builtInSounds'
import { isOwnSoundId, OwnSoundId, OwnSounds } from './ownSounds'

export type SoundChoice = SoundName | OwnSoundId | 'as written'
export type ChannelPicks = { [channel: number]: SoundChoice | undefined }

/** Which sound was picked where, and gives them to the player */
export class SoundPicks {
  private songPick: SoundChoice = 'as written'
  channelPicks: ChannelPicks = {}

  constructor(
    private readonly player: MidiPlayer,
    readonly ownSounds: OwnSounds
  ) {
    ownSounds.onChange(() => this.updatePlayer())
  }

  pickForSong(sound: SoundChoice): void {
    this.songPick = sound
    this.updatePlayer()
  }

  pickForChannels(channelPicks: ChannelPicks): void {
    this.channelPicks = channelPicks
    this.updatePlayer()
  }

  /** For every channel without a sound of its own */
  songSound(): SoundChoice {
    return this.isAvailable(this.songPick) ? this.songPick : 'as written'
  }

  soundOf(channel: number): SoundChoice {
    const pick = this.channelPicks[channel]
    return pick && this.isAvailable(pick) ? pick : this.songSound()
  }

  /** What a channel is playing, or `null` if it can't be edited */
  synthOf(used: UsedChannel): SynthConfig | null {
    const picked = this.resolve(this.soundOf(used.channel))
    const sound = picked ?? writtenSoundOf(used)
    return sound && sound[this.player.currentStrategies().style].config
  }

  /** Songs can still ask for an own sound that has been removed */
  private isAvailable(sound: SoundChoice): boolean {
    return !isOwnSoundId(sound) || this.ownSounds.sounds.has(sound)
  }

  private resolve(sound: SoundChoice): Sound | undefined {
    if (sound === 'as written') return undefined
    if (!isOwnSoundId(sound)) return SOUNDS[sound]
    const ownSound = this.ownSounds.sounds.get(sound)
    return ownSound && createSound(ownSound.synth)
  }

  private updatePlayer(): void {
    this.player.setChannelSounds(
      Object.fromEntries(
        this.player.outputs.channels.map((_, channel) => [
          channel,
          this.resolve(this.soundOf(channel))
        ])
      )
    )
  }
}

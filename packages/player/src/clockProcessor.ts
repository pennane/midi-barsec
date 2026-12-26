// Runs on the audio thread, loaded by clock.ts

// TypeScript doesn't know the audio thread's globals
declare const currentTime: number
declare const registerProcessor: (name: string, processor: unknown) => void
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}

const TICK_INTERVAL = 0.1 // seconds

class ClockProcessor extends AudioWorkletProcessor {
  private nextTick = 0

  /** Called for every block of audio, hundreds of times a second */
  process() {
    if (currentTime >= this.nextTick) {
      this.port.postMessage('tick')
      this.nextTick = currentTime + TICK_INTERVAL
    }
    return true // keep running
  }
}

registerProcessor('clock', ClockProcessor)

export {}

/**
 * Calls `onTick` about 10 times a second for as long as the audio runs.
 * Unlike timers, it doesn't slow down in hidden tabs.
 */
export async function startClock(
  audioContext: AudioContext,
  onTick: () => void
): Promise<void> {
  await audioContext.audioWorklet.addModule(
    new URL('./clockProcessor.js', import.meta.url)
  )
  const clock = new AudioWorkletNode(audioContext, 'clock')
  clock.port.onmessage = onTick
  clock.connect(audioContext.destination)
}

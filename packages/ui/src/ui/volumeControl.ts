/** Louder than this, the loudest songs would clip */
const MAX_VOLUME = 2.5

export function initVolumeControl(volumeGain: GainNode): void {
  const volumeSlider = document.getElementById(
    'volume-slider'
  )! as HTMLInputElement

  volumeSlider.value = String((volumeGain.gain.value / MAX_VOLUME) * 100)

  volumeSlider.addEventListener('input', (event) => {
    const target = event.target as HTMLInputElement
    const volume = parseInt(target.value) / 100

    volumeGain.gain.value = volume * MAX_VOLUME
  })
}

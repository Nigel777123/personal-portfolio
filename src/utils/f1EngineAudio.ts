/**
 * Procedural Web Audio F1 V6 Turbo Hybrid engine synthesizer.
 * Pitch, harmonic resonance, and turbo whine track live RPM, throttle, and ERS Overtake.
 * Zero external assets; lazily initializes AudioContext on explicit user gesture.
 */
class F1EngineAudio {
  private ctx: AudioContext | null = null
  private oscMain: OscillatorNode | null = null
  private oscHarmonic: OscillatorNode | null = null
  private oscTurbo: OscillatorNode | null = null
  private filter: BiquadFilterNode | null = null
  private masterGain: GainNode | null = null
  private turboGain: GainNode | null = null
  private active = false

  private ensureContext(): boolean {
    if (typeof window === 'undefined') return false
    if (this.ctx) return true

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return false

    const ctx = new AudioCtx()
    const masterGain = ctx.createGain()
    masterGain.gain.value = 0
    masterGain.connect(ctx.destination)

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 420
    filter.Q.value = 3.2
    filter.connect(masterGain)

    // V6 fundamental (3 firings per rev -> freq ≈ rpm / 20)
    const oscMain = ctx.createOscillator()
    oscMain.type = 'sawtooth'
    oscMain.frequency.value = 195
    const mainGain = ctx.createGain()
    mainGain.gain.value = 0.24
    oscMain.connect(mainGain)
    mainGain.connect(filter)

    // Upper exhaust harmonic
    const oscHarmonic = ctx.createOscillator()
    oscHarmonic.type = 'triangle'
    oscHarmonic.frequency.value = 390
    const harmGain = ctx.createGain()
    harmGain.gain.value = 0.14
    oscHarmonic.connect(harmGain)
    harmGain.connect(filter)

    // MGU-H / Turbocharger spool whine
    const oscTurbo = ctx.createOscillator()
    oscTurbo.type = 'sine'
    oscTurbo.frequency.value = 1600
    const turboGain = ctx.createGain()
    turboGain.gain.value = 0
    oscTurbo.connect(turboGain)
    turboGain.connect(masterGain)

    oscMain.start()
    oscHarmonic.start()
    oscTurbo.start()

    this.ctx = ctx
    this.oscMain = oscMain
    this.oscHarmonic = oscHarmonic
    this.oscTurbo = oscTurbo
    this.filter = filter
    this.masterGain = masterGain
    this.turboGain = turboGain
    return true
  }

  public setEnabled(enabled: boolean): boolean {
    if (enabled) {
      if (!this.ensureContext() || !this.ctx) return false
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume()
      }
      this.active = true
      return true
    }

    this.active = false
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06)
    }
    return false
  }

  public update(rpm: number, throttle: number, overtake: boolean, worldOpacity: number): void {
    if (!this.active || !this.ctx || !this.oscMain || !this.oscHarmonic || !this.oscTurbo || !this.filter || !this.masterGain || !this.turboGain) {
      return
    }

    const now = this.ctx.currentTime
    const clampedRpm = Math.max(3500, Math.min(13000, rpm))
    // V6 3-cylinder-firings-per-revolution pitch curve
    const baseFreq = (clampedRpm / 60) * 2.55
    const rpmNorm = (clampedRpm - 3500) / 9000

    this.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.03)
    this.oscHarmonic.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.03)

    const filterCutoff = 320 + rpmNorm * 1650 + throttle * 650 + (overtake ? 450 : 0)
    this.filter.frequency.setTargetAtTime(filterCutoff, now, 0.04)

    const turboFreq = 1400 + rpmNorm * 2800 + (overtake ? 900 : 0)
    this.oscTurbo.frequency.setTargetAtTime(turboFreq, now, 0.05)
    const turboVol = Math.max(0, (throttle * 0.035 + (overtake ? 0.045 : 0)) * rpmNorm)
    this.turboGain.gain.setTargetAtTime(turboVol, now, 0.05)

    // Keep volume tasteful & punchy, fading smoothly with worldOpacity
    const targetVol = (0.075 + throttle * 0.095 + rpmNorm * 0.055) * Math.max(0, Math.min(1, worldOpacity))
    this.masterGain.gain.setTargetAtTime(targetVol, now, 0.05)
  }

  public dispose(): void {
    this.active = false
    if (this.ctx) {
      void this.ctx.close()
      this.ctx = null
      this.oscMain = null
      this.oscHarmonic = null
      this.oscTurbo = null
      this.filter = null
      this.masterGain = null
      this.turboGain = null
    }
  }
}

export const f1EngineAudio = new F1EngineAudio()

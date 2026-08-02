class GameAudio {
  constructor () {
    this.context = null
    this.master = null
    this.musicGain = null
    this.musicTimer = null
    this.bot = null
    this.unlock = () => this.resume()
    window.addEventListener('pointerdown', this.unlock, { passive: true })
    window.addEventListener('keydown', this.unlock)
  }

  ensureContext () {
    if (this.context) return
    const AudioContext = window.AudioContext || window.webkitAudioContext
    this.context = new AudioContext()
    this.master = this.context.createGain()
    this.musicGain = this.context.createGain()
    this.musicGain.connect(this.master)
    this.master.connect(this.context.destination)
    this.updateVolumes()
  }

  resume () {
    this.ensureContext()
    if (this.context.state === 'suspended') this.context.resume()
  }

  updateVolumes () {
    if (!this.context) return
    const settings = document.getElementById('options-screen')
    this.master.gain.setTargetAtTime((settings?.sound ?? 50) / 100, this.context.currentTime, 0.02)
    this.musicGain.gain.setTargetAtTime((settings?.music ?? 35) / 100, this.context.currentTime, 0.1)
  }

  tone ({ frequency = 220, duration = 0.08, volume = 0.12, type = 'square', detune = 0, destination } = {}) {
    this.resume()
    if (!this.context || this.master.gain.value === 0) return
    const now = this.context.currentTime
    const oscillator = this.context.createOscillator()
    const gain = this.context.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, now)
    oscillator.detune.setValueAtTime(detune, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    oscillator.connect(gain)
    gain.connect(destination || this.master)
    oscillator.start(now)
    oscillator.stop(now + duration + 0.02)
  }

  noise ({ duration = 0.08, volume = 0.08, playbackRate = 1 } = {}) {
    this.resume()
    const length = Math.max(1, this.context.sampleRate * duration)
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    const source = this.context.createBufferSource()
    const gain = this.context.createGain()
    source.buffer = buffer
    source.playbackRate.value = playbackRate
    gain.gain.setValueAtTime(volume, this.context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, this.context.currentTime + duration)
    source.connect(gain)
    gain.connect(this.master)
    source.start()
  }

  ui (kind = 'click') {
    const sounds = {
      click: [520, 0.045, 0.08],
      inventory: [340, 0.07, 0.1],
      pickup: [700, 0.06, 0.08],
      close: [250, 0.06, 0.08]
    }
    const [frequency, duration, volume] = sounds[kind] || sounds.click
    this.tone({ frequency, duration, volume, type: 'square' })
  }

  world (name, position, volume = 1, pitch = 1) {
    const distance = this.bot?.entity?.position && position ? this.bot.entity.position.distanceTo(position) : 0
    const attenuation = Math.max(0, 1 - distance / 32) * Math.min(volume, 1)
    if (attenuation <= 0.01) return
    const id = String(name || '').toLowerCase()
    if (id.includes('step') || id.includes('hit') || id.includes('break')) {
      this.noise({ duration: id.includes('break') ? 0.16 : 0.055, volume: 0.1 * attenuation, playbackRate: pitch })
    } else if (id.includes('explode') || id.includes('thunder')) {
      this.noise({ duration: 0.6, volume: 0.3 * attenuation, playbackRate: 0.55 })
    } else if (id.includes('hurt') || id.includes('death')) {
      this.tone({ frequency: 120 * pitch, duration: 0.16, volume: 0.16 * attenuation, type: 'sawtooth' })
    } else if (id.includes('door') || id.includes('chest')) {
      this.tone({ frequency: 180 * pitch, duration: 0.09, volume: 0.1 * attenuation, type: 'square' })
    } else if (id.includes('levelup') || id.includes('experience')) {
      this.tone({ frequency: 880 * pitch, duration: 0.2, volume: 0.12 * attenuation, type: 'sine' })
    } else if (id.includes('bow') || id.includes('arrow')) {
      this.noise({ duration: 0.11, volume: 0.08 * attenuation, playbackRate: 1.8 * pitch })
    } else {
      this.tone({ frequency: 280 * pitch, duration: 0.055, volume: 0.035 * attenuation, type: 'triangle' })
    }
  }

  start (bot) {
    this.bot = bot
    bot.on('soundEffectHeard', (name, position, volume, pitch) => this.world(name, position, volume, pitch))
    bot.on('hardcodedSoundEffectHeard', (id, category, position, volume, pitch) => {
      // Mineflayer also emits a dummy hardcoded event for named sounds.
      if (id === 0 && category === 'master') return
      this.world(category || id, position, volume, pitch)
    })
    bot.on('entityHurt', entity => {
      if (entity === bot.entity) this.world('hurt', entity.position, 1, 1)
    })
    this.scheduleMusic(15000)
  }

  scheduleMusic (delay = 45000 + Math.random() * 45000) {
    window.clearTimeout(this.musicTimer)
    this.musicTimer = window.setTimeout(() => {
      this.playMusicPhrase()
      this.scheduleMusic()
    }, delay)
  }

  playMusicPhrase () {
    this.resume()
    const settings = document.getElementById('options-screen')
    if ((settings?.music ?? 35) <= 0) return
    const root = [110, 130.81, 146.83, 164.81][Math.floor(Math.random() * 4)]
    const notes = [1, 1.25, 1.5, 2]
    notes.forEach((ratio, index) => {
      window.setTimeout(() => this.tone({
        frequency: root * ratio,
        duration: 3.5,
        volume: 0.055,
        type: 'sine',
        destination: this.musicGain
      }), index * 1700)
    })
  }
}

const gameAudio = new GameAudio()
module.exports = gameAudio

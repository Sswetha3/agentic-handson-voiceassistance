/**
 * vad.js — Voice Activity Detection (VAD)
 *
 * Uses Web Audio API to continuously monitor microphone volume.
 * When speech is detected while system is speaking → interrupts TTS → listens.
 * After user finishes speaking → processes command.
 *
 * Hands-free flow:
 *   System speaks → User starts speaking → VAD detects → TTS stops → Mic captures → Process
 */

const VAD = {
  // Config
  SPEAKING_THRESHOLD: 18,     // RMS volume level to trigger speech detection
  SILENCE_THRESHOLD:  8,      // RMS below this = silence
  SILENCE_DURATION:   1200,   // ms of silence before treating speech as finished
  MIN_SPEECH_DURATION: 300,   // ms minimum speech to register (filters noise)

  // State
  audioCtx:     null,
  analyser:     null,
  microphone:   null,
  stream:       null,
  monitoring:   false,
  userSpeaking: false,
  speechStart:  null,
  silenceTimer: null,
  animFrame:    null,

  // Callbacks (set by app)
  onSpeechStart:  null,  // called when user starts speaking
  onSpeechEnd:    null,  // called with audio data when user finishes
  onVolumeUpdate: null,  // called with volume 0-100 for UI

  // Start always-on monitoring
  async start() {
    if (this.monitoring) return;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, sampleRate: 16000 }
      });
      this.audioCtx  = new (window.AudioContext || window.webkitAudioContext)();
      this.analyser  = this.audioCtx.createAnalyser();
      this.microphone = this.audioCtx.createMediaStreamSource(this.stream);
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.4;
      this.microphone.connect(this.analyser);
      this.monitoring = true;
      this._monitor();
      console.log('[VAD] Always-on monitoring started');
    } catch(e) {
      console.warn('[VAD] Could not start:', e.message);
    }
  },

  stop() {
    this.monitoring = false;
    if (this.animFrame) cancelAnimationFrame(this.animFrame);
    if (this.stream)    this.stream.getTracks().forEach(t => t.stop());
    if (this.audioCtx)  this.audioCtx.close().catch(()=>{});
    this.audioCtx = this.analyser = this.microphone = this.stream = null;
    this.userSpeaking = false;
  },

  _monitor() {
    if (!this.monitoring) return;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);

    // Calculate RMS volume
    const rms = Math.sqrt(data.reduce((sum, v) => sum + v*v, 0) / data.length);
    const vol = Math.min(100, Math.round(rms * 2));

    if (this.onVolumeUpdate) this.onVolumeUpdate(vol);

    if (rms > this.SPEAKING_THRESHOLD) {
      // Speech detected
      clearTimeout(this.silenceTimer);
      if (!this.userSpeaking) {
        this.userSpeaking = true;
        this.speechStart  = Date.now();
        if (this.onSpeechStart) this.onSpeechStart();
      }
    } else if (rms < this.SILENCE_THRESHOLD && this.userSpeaking) {
      // Possible end of speech
      if (!this.silenceTimer) {
        this.silenceTimer = setTimeout(() => {
          const duration = Date.now() - (this.speechStart || Date.now());
          if (duration >= this.MIN_SPEECH_DURATION) {
            if (this.onSpeechEnd) this.onSpeechEnd();
          }
          this.userSpeaking = false;
          this.speechStart  = null;
          this.silenceTimer = null;
        }, this.SILENCE_DURATION);
      }
    }

    this.animFrame = requestAnimationFrame(() => this._monitor());
  },

  // Temporarily pause VAD (e.g. while STT recognition is running)
  pause()  { this.monitoring = false; if (this.animFrame) cancelAnimationFrame(this.animFrame); },
  resume() { if (!this.monitoring && this.analyser) { this.monitoring = true; this._monitor(); } },
};

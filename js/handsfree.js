/**
 * handsfree.js — Hands-Free Voice Controller
 *
 * Ties together:
 *   VAD     → detects when user starts/stops speaking
 *   STT     → Web Speech API transcription
 *   TTS     → speech synthesis (from app.js)
 *
 * Flow:
 *   1. VAD always listening in background
 *   2. User starts speaking → TTS stops immediately → STT starts
 *   3. User stops speaking (silence detected) → STT finalises
 *   4. Transcript sent to handleInput()
 *   5. System processes, speaks response
 *   6. Go back to step 1
 *
 * Visual states shown on orb:
 *   idle      → pulsing gently (always listening)
 *   detecting → user started speaking
 *   listening → STT capturing
 *   thinking  → processing
 *   speaking  → TTS playing
 */

const HandsFree = {
  active:       false,
  sttRecog:     null,
  sttRunning:   false,
  lastTranscript: '',

  // Start hands-free mode
  async enable() {
    if (this.active) return;
    this.active = true;

    // Update UI
    this._setOrbHandsFree(true);
    showAIResponse(
      'Hands-free mode on. Just speak anytime — I\'m always listening.',
      'Hands-free mode activated. Just speak anytime, I am always listening.'
    );

    // Wire VAD callbacks
    VAD.onSpeechStart  = () => this._onSpeechDetected();
    VAD.onVolumeUpdate = (vol) => this._updateVolumeBars(vol);
    VAD.onSpeechEnd    = () => {};  // STT handles end

    // Start always-on VAD
    await VAD.start();
    console.log('[HandsFree] Enabled');
  },

  disable() {
    if (!this.active) return;
    this.active = false;
    VAD.stop();
    this._stopSTT();
    this._setOrbHandsFree(false);
    setOrbState('idle');
    showAIResponse('Hands-free mode off.', 'Hands-free mode off.');
    console.log('[HandsFree] Disabled');
  },

  toggle() {
    if (this.active) this.disable(); else this.enable();
  },

  // Called by VAD when voice activity detected
  _onSpeechDetected() {
    if (!this.active) return;
    if (isProcessing) return; // system processing — ignore

    // Stop TTS immediately
    stopSpeaking();

    // Update orb
    setOrbState('listening');

    // Start STT
    this._startSTT();
  },

  _startSTT() {
    if (this.sttRunning) return;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    VAD.pause(); // pause VAD while STT runs (they conflict)

    this.sttRecog = new SR();
    this.sttRecog.lang = 'en-IN';
    this.sttRecog.continuous = false;
    this.sttRecog.interimResults = true;
    this.sttRecog.maxAlternatives = 1;

    this.sttRecog.onresult = (e) => {
      const transcript = Array.from(e.results).map(r => r[0].transcript).join(' ');
      this.lastTranscript = transcript;

      // Show live transcript
      const tb = document.getElementById('transcript-box');
      if (tb) { tb.textContent = transcript; tb.classList.add('active'); }

      if (e.results[e.results.length - 1].isFinal) {
        this._stopSTT();
        this._processTranscript(transcript.trim());
      }
    };

    this.sttRecog.onerror = (e) => {
      this._stopSTT();
      if (e.error !== 'no-speech' && e.error !== 'aborted') {
        console.warn('[STT] Error:', e.error);
      }
    };

    this.sttRecog.onend = () => {
      this._stopSTT();
      // If we got a transcript already handle it
      if (this.lastTranscript && !isProcessing) {
        this._processTranscript(this.lastTranscript.trim());
        this.lastTranscript = '';
      }
    };

    this.sttRunning = true;
    try { this.sttRecog.start(); } catch(e) { this._stopSTT(); }
  },

  _stopSTT() {
    this.sttRunning = false;
    if (this.sttRecog) {
      try { this.sttRecog.stop(); } catch(e){}
      this.sttRecog = null;
    }
    // Resume VAD after STT done
    if (this.active) {
      setTimeout(() => VAD.resume(), 500);
    }
    if (!isProcessing) setOrbState('idle');
  },

  async _processTranscript(text) {
    if (!text || text.length < 2) {
      if (this.active) setTimeout(() => VAD.resume(), 300);
      return;
    }
    console.log('[HandsFree] Processing:', text);
    this.lastTranscript = '';

    // If menu is open — try menu voice selection first
    const menuArea = document.getElementById('menu-area');
    if (menuArea && menuArea.style.display !== 'none' && menuArea.innerHTML) {
      const handled = _tryMenuVoiceOrder(text.toLowerCase());
      if (handled) return;
    }

    // Send to main handler
    await handleInput(text);
  },

  _updateVolumeBars(vol) {
    // Animate orb ring based on volume when in idle/listening state
    const core = document.getElementById('orb-core');
    if (!core || isProcessing) return;
    if (vol > 15) {
      const scale = 1 + (vol / 400);
      core.style.transform = `scale(${scale})`;
      setOrbState('listening');
    } else {
      core.style.transform = 'scale(1)';
      if (!isListening && !isProcessing) setOrbState('idle');
    }
  },

  _setOrbHandsFree(on) {
    const btn = document.getElementById('handsfree-btn');
    if (!btn) return;
    if (on) {
      btn.textContent = '🟢 Hands-Free ON';
      btn.classList.add('active');
    } else {
      btn.textContent = '🎙️ Hands-Free';
      btn.classList.remove('active');
    }
  },
};

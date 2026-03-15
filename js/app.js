/**
 * app.js — AI-VAOM Application
 *
 * Powered by Multi-Agent AI system (agents.js)
 * Each user input goes through the Agent Pipeline:
 *   Voice → Orchestrator → Order/Modify/Cancel Agent → Response Agent → Voice + Text output
 */

// ─── State ────────────────────────────────────────────────────────────────────
let orders        = JSON.parse(localStorage.getItem('vaom_orders') || '[]');
let isListening   = false;
let isProcessing  = false;
let recognition   = null;
let currentFilter = 'all';
let draftOrder    = null;
let modifyTarget  = null;
let modState      = {};
let draftMicActive   = false;
let draftRecognition = null;
let modMicActive     = false;
let modRecognition   = null;

// ─── Persistence ──────────────────────────────────────────────────────────────
function saveOrders()  { localStorage.setItem('vaom_orders', JSON.stringify(orders)); }
function genId()       { return 'VAOM-' + Math.random().toString(36).substr(2,6).toUpperCase(); }
function formatPrice(n){ return '₹' + Number(n).toLocaleString('en-IN'); }
function calcTotal(priceStr, qty) {
  const n = parseFloat(String(priceStr).replace(/[^0-9.]/g,'')) || 0;
  return formatPrice(n * qty);
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span class="toast-icon">${type==='success'?'✓':'✗'}</span><span>${msg}</span>`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ─── TTS Engine — pauseable, item-by-item, interruptible ─────────────────────
let ttsQueue      = [];   // array of sentences to speak one by one
let ttsCurrent    = null; // current utterance
let ttsPaused     = false;
let ttsActive     = false;

function speak(text) {
  if (!window.speechSynthesis || !text) return;
  stopSpeaking();
  const clean = _cleanForTTS(text);
  if (!clean) return;
  _speakSentence(clean);
}

// Speak a long menu item-by-item so user can interrupt at any point
function speakQueue(sentences) {
  stopSpeaking();
  ttsQueue = sentences.filter(Boolean).map(_cleanForTTS).filter(Boolean);
  ttsPaused = false;
  ttsActive = true;
  setOrbState('speaking');
  _nextInQueue();
  _showTTSControls(true);
}

function _nextInQueue() {
  if (ttsPaused || !ttsActive || ttsQueue.length === 0) {
    if (ttsQueue.length === 0) { ttsActive = false; _showTTSControls(false); }
    return;
  }
  const sentence = ttsQueue.shift();
  const u = new SpeechSynthesisUtterance(sentence);
  u.rate = 1.0; u.pitch = 1.05; u.volume = 1.0; u.lang = 'en-IN';
  const voices = speechSynthesis.getVoices();
  const v = voices.find(v => v.name.includes('Google') && v.lang === 'en-IN')
         || voices.find(v => v.lang.startsWith('en-IN'))
         || voices.find(v => v.lang.startsWith('en'));
  if (v) u.voice = v;
  u.onend   = () => { ttsCurrent = null; setTimeout(_nextInQueue, 120); };
  u.onerror = () => { ttsCurrent = null; setTimeout(_nextInQueue, 120); };
  u.onstart = () => {
    const badge = document.getElementById('speaking-badge');
    if (badge) badge.style.display = 'inline-flex';
  };
  ttsCurrent = u;
  speechSynthesis.speak(u);
}

function _speakSentence(text) {
  if (!window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1.0; u.pitch = 1.05; u.volume = 1.0; u.lang = 'en-IN';
  const voices = speechSynthesis.getVoices();
  const v = voices.find(v => v.name.includes('Google') && v.lang === 'en-IN')
         || voices.find(v => v.lang.startsWith('en-IN'))
         || voices.find(v => v.lang.startsWith('en'));
  if (v) u.voice = v;
  u.onstart = () => { const b = document.getElementById('speaking-badge'); if (b) b.style.display = 'inline-flex'; };
  u.onend = u.onerror = () => { ttsActive = false; _showTTSControls(false); const b = document.getElementById('speaking-badge'); if (b) b.style.display = 'none'; };
  ttsActive = true;
  speechSynthesis.speak(u);
}

function pauseSpeaking() {
  if (speechSynthesis.speaking) { speechSynthesis.pause(); ttsPaused = true; }
  _showTTSControls(true, true);
}

function resumeSpeaking() {
  ttsPaused = false;
  if (speechSynthesis.paused) { speechSynthesis.resume(); }
  else _nextInQueue();
  _showTTSControls(true, false);
}

function stopSpeaking() {
  ttsQueue = []; ttsActive = false; ttsPaused = false; ttsCurrent = null;
  speechSynthesis.cancel();
  _showTTSControls(false);
  const b = document.getElementById('speaking-badge'); if (b) b.style.display = 'none';
  if (!isProcessing && !isListening) setOrbState('idle');
}

function _showTTSControls(show, paused = false) {
  const bar = document.getElementById('tts-control-bar');
  if (!bar) return;
  bar.style.display = show ? 'flex' : 'none';
  const pauseBtn  = document.getElementById('tts-pause-btn');
  const resumeBtn = document.getElementById('tts-resume-btn');
  if (pauseBtn)  pauseBtn.style.display  = paused ? 'none' : 'inline-flex';
  if (resumeBtn) resumeBtn.style.display = paused ? 'inline-flex' : 'none';
}

function _cleanForTTS(text) {
  return text
    .replace(/[\u{1F300}-\u{1FFFF}]/gu, '')
    .replace(/[✓✅⚠️🔍💾🎙️🔗💡✕✗📋🚚✏️🗑️⭐📐🎨📝🌐]/g, '')
    .replace(/₹/g, 'rupees ')
    .replace(/·/g, ',')
    .replace(/[#*_~`]/g, '')
    .replace(/\s+/g, ' ').trim();
}

// ─── Show AI response — always speaks too ────────────────────────────────────
function showAIResponse(text, speakOverride) {
  if (!text) return;
  const el = document.getElementById('ai-response-text');
  if (el) el.textContent = text;
  const area = document.getElementById('ai-response-area');
  if (area) area.classList.add('visible');
  if (speakOverride !== null) {
    const voices = speechSynthesis.getVoices();
    if (voices.length > 0) speak(speakOverride || text);
    else { speechSynthesis.onvoiceschanged = () => { speechSynthesis.onvoiceschanged = null; speak(speakOverride || text); }; setTimeout(() => speak(speakOverride || text), 500); }
  }
}

// ─── Agent status indicator ───────────────────────────────────────────────────
function showAgentStatus(step) {
  const steps = {
    orchestrator: '🧠 Orchestrator Agent: Understanding intent…',
    order:        '🛒 Order Agent: Finding best match…',
    modify:       '✏️ Modify Agent: Processing changes…',
    cancel:       '🗑️ Cancel Agent: Identifying order…',
    response:     '🎙️ Response Agent: Generating reply…',
    done:         '',
  };
  const el = document.getElementById('agent-status');
  if (el) {
    el.textContent = steps[step] || '';
    el.style.display = step === 'done' ? 'none' : 'block';
  }
}

// ─── Pages ────────────────────────────────────────────────────────────────────
function showPage(pg) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-'+pg).classList.add('active');
  const btn = document.getElementById('btn-'+pg);
  if (btn) btn.classList.add('active');
  if (pg === 'orders') renderOrders();
  if (pg === 'agent')  renderAgentBuilder();
}

// ─── Orb states ───────────────────────────────────────────────────────────────
function setOrbState(state) {
  const core   = document.getElementById('orb-core');
  const waves  = document.getElementById('voice-waves');
  const status = document.getElementById('orb-status');
  const icon   = document.getElementById('mic-icon');
  core.style.background = ''; core.style.boxShadow = '';
  core.classList.remove('listening','handsfree');
  waves.classList.remove('active');
  status.classList.remove('active');

  if (state === 'listening') {
    core.classList.add('listening');
    waves.classList.add('active');
    status.textContent = HandsFree.active ? '🟢 Listening… speak now' : 'Listening… speak now';
    status.classList.add('active');
    icon.textContent = '🎤';
  } else if (state === 'thinking') {
    core.style.background = 'radial-gradient(circle at 35% 35%,#fbbf24,#f59e0b,#d97706)';
    core.style.boxShadow  = '0 0 40px rgba(251,191,36,.6)';
    status.textContent = 'AI Agents thinking…';
    status.classList.add('active');
    icon.textContent = '🤔';
  } else if (state === 'speaking') {
    core.style.background = 'radial-gradient(circle at 35% 35%,#34d399,#10b981,#059669)';
    core.style.boxShadow  = '0 0 30px rgba(52,211,153,.4)';
    status.textContent = '🔊 Speaking… just talk to interrupt';
    status.classList.add('active');
    icon.textContent = '🔊';
  } else {
    // idle
    if (HandsFree.active) {
      core.classList.add('handsfree');
      status.textContent = '🟢 Hands-free: always listening';
      status.classList.add('active');
      icon.textContent = '👂';
    } else {
      status.textContent = 'Tap to speak · or enable Hands-Free above';
      icon.textContent = '🎙️';
    }
  }
}

// ─── Voice Recognition ────────────────────────────────────────────────────────
function toggleListening() {
  if (isListening) stopListening(); else startListening();
}

function startListening() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { showToast('Voice not supported — use text input below', 'error'); return; }

  // STOP any ongoing TTS immediately — user wants to speak
  stopSpeaking();

  recognition = new SR();
  recognition.lang = 'en-IN';
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.onresult = (e) => {
    const t = Array.from(e.results).map(x => x[0].transcript).join(' ');
    const tb = document.getElementById('transcript-box');
    tb.textContent = t; tb.classList.add('active');
    if (e.results[e.results.length-1].isFinal) {
      stopListening();
      // If menu is open — try voice select on menu first
      const menuArea = document.getElementById('menu-area');
      if (menuArea && menuArea.style.display !== 'none' && menuArea.innerHTML) {
        const handled = _tryMenuVoiceOrder(t);
        if (handled) return;
      }
      handleInput(t);
    }
  };
  recognition.onerror = (e) => { stopListening(); if (e.error !== 'no-speech') showToast('Mic error: ' + e.error, 'error'); };
  recognition.onend = () => { if (isListening) stopListening(); };
  isListening = true;
  setOrbState('listening');
  try { recognition.start(); } catch(e){}
  // Short beep-style confirmation — doesn't interrupt user
  setTimeout(() => { if (isListening) _playBeep(); }, 100);
}

function stopListening() {
  isListening = false;
  if (recognition) { try { recognition.stop(); } catch(e){} }
  setOrbState('idle');
}

// Short audio beep — signals mic is open without saying a word (no TTS overlap)
function _playBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.value = 880; osc.type = 'sine';
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.15);
  } catch(e) {}
}

// Try to match spoken text against currently open menu items
// Returns true if matched and order initiated
function _tryMenuVoiceOrder(lower) {
  // "stop" / "close menu"
  if (/\b(stop|close|exit|back|go back)\b/.test(lower)) {
    stopSpeaking(); closeMenu();
    convState = 'idle'; openMenuCat = null;
    const msg = 'Menu closed. What would you like to do?';
    showAIResponse(msg, msg); return true;
  }
  // Search all visible menu item cards
  let bestMatch = null, bestScore = 0;
  document.querySelectorAll('.menu-item-card').forEach(card => {
    const nameEl = card.querySelector('.menu-item-name');
    if (!nameEl) return;
    const itemName = nameEl.textContent.toLowerCase().trim();
    let score = 0;
    if (lower.includes(itemName)) score += itemName.length * 3;
    itemName.split(/\s+/).forEach(w => { if (w.length>2 && lower.includes(w)) score+=w.length; });
    lower.split(/\s+/).forEach(w => { if (w.length>2 && itemName.includes(w)) score+=w.length; });
    if (score > bestScore) { bestScore=score; bestMatch={ name:nameEl.textContent.trim(), card }; }
  });
  if (bestMatch && bestScore >= 4) {
    bestMatch.card.style.borderColor='rgba(52,211,153,.7)';
    bestMatch.card.style.boxShadow='0 0 16px rgba(52,211,153,.3)';
    setTimeout(()=>{ bestMatch.card.style.borderColor=''; bestMatch.card.style.boxShadow=''; },2000);
    _runLocal(`I want ${bestMatch.name}`).then(result => {
      if (result.signals && result.signals.orderDraft) {
        pendingOrder = result.signals.orderDraft;
        convState    = 'item_selected';
        _readItemAndAskConfirm(pendingOrder);
      } else {
        orderFromMenu(bestMatch.name, '');
      }
    });
    return true;
  }
  return false;
}

// ─── Input Routing ────────────────────────────────────────────────────────────
function processManualInput() {
  const val = document.getElementById('manual-input').value.trim();
  if (!val) return;
  document.getElementById('transcript-box').textContent = val;
  document.getElementById('transcript-box').classList.add('active');
  document.getElementById('manual-input').value = '';
  handleInput(val);
}

function simulateOrder(text) {
  document.getElementById('transcript-box').textContent = text;
  document.getElementById('transcript-box').classList.add('active');
  handleInput(text);
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('manual-input').addEventListener('keydown', e => { if (e.key==='Enter') processManualInput(); });
  window.speechSynthesis && window.speechSynthesis.getVoices();
  renderOrders();
  updateOrderCount();
});

// ═══════════════════════════════════════════════════════════════════════════════
//  MAIN HANDLER — agent with automatic local fallback
// ═══════════════════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════════════════
//  CONVERSATIONAL STATE MACHINE — pure voice, no buttons needed
//
//  States:
//   idle          → waiting for user
//   menu_open     → menu displayed silently, waiting for item name
//   item_selected → item found, reading details, waiting for "confirm"
//   order_placed  → order in cart, cancel window active
// ═══════════════════════════════════════════════════════════════════════════════

let convState    = 'idle';
let pendingOrder = null;
let openMenuCat  = null;

async function handleInput(text) {
  if (isProcessing) return;
  const t     = text.trim();
  const lower = t.toLowerCase();
  if (!t) return;

  stopSpeaking(); // always stop TTS when user speaks

  // ── Cancel within cart window ─────────────────────────────────────────────
  if (/\b(cancel|stop|undo|remove)\b/.test(lower) && Object.keys(cartTimers).length > 0) {
    const handled = voiceCancelFromCart(lower);
    if (handled) return;
  }

  // ── Universal back / stop ─────────────────────────────────────────────────
  if (/\b(stop|go back|main menu|home|never mind|forget it)\b/.test(lower)) {
    convState = 'idle'; pendingOrder = null; closeMenu();
    document.getElementById('draft-slip-area').style.display = 'none';
    const msg = 'Okay, back to start. What would you like to do?';
    showAIResponse(msg, msg); return;
  }

  // ── STATE: menu_open — match spoken name to menu item ─────────────────────
  if (convState === 'menu_open' && openMenuCat) {
    const matched = _tryMenuVoiceOrder(lower);
    if (matched) return;
    // No match — fall through to normal handling
  }

  // ── STATE: item_selected — waiting for confirm/cancel ─────────────────────
  if (convState === 'item_selected' && pendingOrder) {
    if (/\b(yes|confirm|place|ok|okay|order it|add to cart|proceed|sure)\b/.test(lower)) {
      _confirmPendingOrder(); return;
    }
    if (/\b(no|cancel|discard|dont|different|change|wrong)\b/.test(lower)) {
      pendingOrder = null;
      convState    = openMenuCat ? 'menu_open' : 'idle';
      document.getElementById('draft-slip-area').style.display = 'none';
      const msg = openMenuCat
        ? 'Order cancelled. Menu is open — say another item name.'
        : 'Cancelled. What would you like to order?';
      showAIResponse(msg, msg); return;
    }
    // User said something else — treat as new item
    pendingOrder = null; convState = 'idle';
  }

  isProcessing = true; setOrbState('thinking');

  // ── Detect category browse ─────────────────────────────────────────────────
  const menuCat = detectMenuIntent(lower);
  if (menuCat) {
    isProcessing = false; setOrbState('idle');
    convState = 'menu_open'; openMenuCat = menuCat;
    document.getElementById('draft-slip-area').style.display = 'none';
    document.getElementById('confirmed-slip').style.display  = 'none';
    showCategoryMenu(menuCat); return;
  }

  // ── Cancel existing order ──────────────────────────────────────────────────
  if (/\b(cancel|delete|remove)\b/.test(lower) && !/\border\b.*(food|item|product)/i.test(lower)) {
    isProcessing = false; setOrbState('idle');
    const target = _findOrderByText(lower) || orders.find(o=>!o.deleted&&o.status!=='delivered');
    if (target) {
      deleteOrderById(target.id, false);
      const msg = `Order of ${target.item} has been cancelled.`;
      showAIResponse(msg, msg);
    } else showAIResponse('No active orders to cancel.', 'No active orders to cancel.');
    return;
  }

  // ── Modify order ──────────────────────────────────────────────────────────
  if (/\b(modify|change|update|edit)\b/.test(lower) && /\border\b/.test(lower)) {
    isProcessing = false; setOrbState('idle');
    const target = _findOrderByText(lower) || orders.find(o=>!o.deleted&&o.status!=='delivered');
    if (target) {
      showPage('orders'); setTimeout(()=>openModifyPanel(target.id),300);
      const msg = `Opening modify for your ${target.item}.`;
      showAIResponse(msg, msg);
    } else showAIResponse('No active order found to modify.','No active order found.');
    return;
  }

  // ── Find item ─────────────────────────────────────────────────────────────
  document.getElementById('ai-response-area').classList.add('visible');
  const statusEl = document.getElementById('agent-status');
  if (statusEl) { statusEl.textContent = '🔍 Finding your item…'; statusEl.style.display = 'block'; }
  window._vaomOrders = orders;

  let result;
  const apiKey = localStorage.getItem('vaom_api_key') || '';
  try {
    if (apiKey) result = await runAgent(t, orders);
    if (!result || !result.signals || Object.keys(result.signals).length === 0)
      result = await _runLocal(t);
  } catch(e) { result = await _runLocal(t); }

  isProcessing = false; setOrbState('idle');
  if (statusEl) statusEl.style.display = 'none';
  document.querySelectorAll('.agent-node').forEach(n=>n.classList.remove('active'));

  const signals = result.signals || {};

  if (signals.orderDraft) {
    pendingOrder = signals.orderDraft;
    convState    = 'item_selected';
    _readItemAndAskConfirm(pendingOrder);
  } else if (signals.modifyTarget) {
    const { orderId } = signals.modifyTarget;
    const order = orders.find(o=>o.id===orderId);
    showAIResponse(result.response, result.response);
    if (order) { showPage('orders'); setTimeout(()=>openModifyPanel(orderId),300); }
  } else if (signals.cancelTarget) {
    deleteOrderById(signals.cancelTarget, false);
    showAIResponse(result.response, result.response);
  } else {
    const msg = result.response || "I couldn't find that. Say: I want to order food, or name an item directly.";
    showAIResponse(msg, msg);
  }
}

// ─── Read item details and ask for confirmation (voice only) ──────────────────
function _readItemAndAskConfirm(d) {
  const isFood = d.category === 'food' || d.category === 'grocery';
  const sentences = [];
  sentences.push(`I found ${d.itemClean}.`);
  if (isFood && d.restaurantName) sentences.push(`From ${d.restaurantName}.`);
  else if (d.brand)               sentences.push(`Brand ${d.brand}.`);
  if (d.seller)                   sentences.push(`Sold by ${d.seller}.`);
  sentences.push(`On ${d.platform}.`);
  if (d.restaurantAddress)        sentences.push(`Located at ${d.restaurantAddress}.`);
  if (d.restaurantRating)         sentences.push(`Rating ${d.restaurantRating} stars.`);
  else if (d.rating)              sentences.push(`Rating ${d.rating} stars.`);
  if (d.qty > 1)                  sentences.push(`Quantity ${d.qty} ${d.unit}.`);
  if (d.size)                     sentences.push(`Size ${d.size}.`);
  if (d.color)                    sentences.push(`Color ${d.color}.`);
  sentences.push(`Price is ${d.price}.`);
  sentences.push(`Delivery in ${d.deliveryTime}. Fee ${d.deliveryFee}.`);
  sentences.push(`Say confirm to place this order, or say cancel to go back.`);

  showAIResponse(
    `Found: ${d.itemClean} — ${d.price} on ${d.platform}. Say "confirm" to order or "cancel" to go back.`,
    null
  );
  speakQueue(sentences);
  showDraftSlip(d); // visual only — voice drives the flow
}

// ─── Confirm pending order ────────────────────────────────────────────────────
function _confirmPendingOrder() {
  if (!pendingOrder) return;
  const draft = { ...pendingOrder };
  pendingOrder = null;
  convState    = 'order_placed';
  closeMenu(); openMenuCat = null;
  speak('Confirming your order now.');
  const btn = document.querySelector('.confirm-order-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Placing order…'; }
  runOrderFlow(draft);
}

// ─── Find order in text ───────────────────────────────────────────────────────
function _findOrderByText(lower) {
  const stripped = lower.replace(/\b(cancel|delete|remove|modify|change|order|my|the|a|an)\b/g,'').trim();
  let best = 0, bestO = null;
  for (const o of orders) {
    if (o.deleted) continue;
    const il = o.item.toLowerCase();
    let score = lower.includes(il) ? il.length*3 : 0;
    stripped.split(/\s+/).filter(w=>w.length>2).forEach(w=>{ if(il.includes(w)) score+=w.length; });
    if (score > best) { best=score; bestO=o; }
  }
  return best>=3 ? bestO : null;
}

// ── Always-works local processor — self-contained, no external dependencies ───
async function _runLocal(text) {
  try {
    const lower = text.toLowerCase().trim();

    // ── Cancel ──────────────────────────────────────────────────────────────
    if (/\b(cancel|delete|remove|stop)\b/.test(lower)) {
      const stripped = lower.replace(/\b(cancel|delete|remove|stop|order|my|the|a|an)\b/g,'').trim();
      let best = 0, bestOrder = null;
      for (const o of orders) {
        if (o.deleted) continue;
        const il = o.item.toLowerCase();
        let score = lower.includes(il) ? il.length * 3 : 0;
        stripped.split(/\s+/).filter(w=>w.length>2).forEach(w => { if (il.includes(w)) score += w.length; });
        if (score > best) { best = score; bestOrder = o; }
      }
      const target = (best >= 3 ? bestOrder : null) || orders.find(o => !o.deleted && o.status !== 'delivered');
      if (target) return { response: `Cancelling your order of ${target.item}.`, signals: { cancelTarget: target.id } };
      return { response: 'No active orders to cancel.', signals: {} };
    }

    // ── Modify ───────────────────────────────────────────────────────────────
    if (/\b(modify|edit|change my order|update my order)\b/.test(lower) ||
        (/\b(change|update)\b/.test(lower) && /\b(order|quantity|size|color)\b/.test(lower))) {
      const stripped = lower.replace(/\b(modify|edit|change|update|order|my|the|a|an)\b/g,'').trim();
      let best = 0, bestOrder = null;
      for (const o of orders) {
        if (o.deleted) continue;
        const il = o.item.toLowerCase();
        let score = lower.includes(il) ? il.length * 3 : 0;
        stripped.split(/\s+/).filter(w=>w.length>2).forEach(w => { if (il.includes(w)) score += w.length; });
        if (score > best) { best = score; bestOrder = o; }
      }
      const target = (best >= 3 ? bestOrder : null) || orders.find(o => !o.deleted && o.status !== 'delivered');
      if (target) return { response: `Opening modify panel for your ${target.item}.`, signals: { modifyTarget: { orderId: target.id, changes: {} } } };
      return { response: 'No active order found to modify.', signals: {} };
    }

    // ── Order — search metadata ───────────────────────────────────────────────
    if (typeof findBestProduct !== 'function' || typeof formatPrice !== 'function') {
      throw new Error('metadata not loaded');
    }

    const { product, platformKey, platformData } = findBestProduct(text);
    if (!product || !platformData) {
      return { response: "I couldn't find that item. Try: I want masala dosa, buy Nike shoes, or Order Dolo 650.", signals: {} };
    }

    // Qty
    let qty = 1;
    const qm = lower.match(/\b(\d+)\b/);
    if (qm) qty = Math.max(1, +qm[1]);
    else { const nw={'one':1,'two':2,'three':3,'four':4,'five':5,'six':6,'seven':7,'eight':8,'nine':9,'ten':10,'couple':2,'dozen':12}; for(const[k,v] of Object.entries(nw)) if(new RegExp('\\b'+k+'\\b').test(lower)){qty=v;break;} }

    // Size
    let size = null;
    const sex = lower.match(/\bsize\s+([a-z0-9]+)/i); if(sex) size=sex[1].toUpperCase();
    else if(/\bxxl\b/.test(lower)) size='XXL'; else if(/\bxl\b/.test(lower)) size='XL';
    else if(['shirt','tshirt','t-shirt','jeans','shoe','kurta','dress'].some(w=>lower.includes(w))) {
      if(/\blarge\b/.test(lower))size='L'; else if(/\bmedium\b/.test(lower))size='M'; else if(/\bsmall\b/.test(lower))size='S';
    }

    // Color
    let color = null;
    for(const c of['red','blue','green','black','white','yellow','orange','pink','purple','grey','brown','navy','beige','cream','gold','silver','maroon'])
      if(lower.includes(c)){color=c[0].toUpperCase()+c.slice(1);break;}

    // Unit
    let unit='piece';
    if(/shoe|pair|sandal|sneaker/.test(lower)||/shoe|sandal/.test(product.name.toLowerCase()))unit='pairs';
    else if(product.isFood&&/dosa|idli|biryani|burger|pizza/.test((product.name||'').toLowerCase()))unit='plates';
    else if(/\bkg\b|kilo/.test(lower))unit='kg';
    else if(/pack|packet/.test(lower))unit='packets';

    const unitPrice = formatPrice(product.price);
    const total     = formatPrice(product.price * qty);
    const isFood    = product.isFood;

    const draft = {
      itemClean:    product.name,
      category:     isFood ? 'food' : (product.category || 'other'),
      emoji:        product.emoji || (isFood ? '🍽️' : '🛒'),
      platform:     platformData.name,
      platformColor:platformData.color,
      platformLogo: platformData.logo,
      seller:       isFood ? product.restaurantName : (product.seller || product.brand || platformData.name),
      restaurantName:    isFood ? product.restaurantName    : null,
      restaurantRating:  isFood ? product.restaurantRating  : null,
      restaurantAddress: isFood ? product.restaurantAddress : null,
      brand:   product.brand  || null,
      rating:  product.rating || null,
      reviews: product.reviews|| null,
      qty, unit, size, color, notes: null,
      unitPrice, price: total,
      deliveryTime: product.deliveryTime  || '2-4 days',
      deliveryFee:  product.deliveryFee   || (isFood ? '₹30' : 'Free'),
      deliveryType: (isFood || platformKey === 'blinkit' || platformKey === 'zepto') ? 'express' : 'standard',
    };

    return {
      response: `Found ${product.name} on ${platformData.name} for ${total}. Review and confirm your order.`,
      signals:  { orderDraft: draft },
    };

  } catch(err) {
    console.error('[_runLocal error]', err);
    // Last-resort: try findBestProduct directly
    try {
      const { product, platformData } = findBestProduct(text);
      if (product && platformData) {
        const total = formatPrice(product.price);
        return {
          response: `Found ${product.name} on ${platformData.name} for ${total}.`,
          signals: { orderDraft: { itemClean: product.name, platform: platformData.name, platformColor: platformData.color, platformLogo: platformData.logo, seller: product.restaurantName || product.seller || platformData.name, emoji: product.emoji || '🛒', category: product.isFood?'food':'other', qty:1, unit:'piece', size:null, color:null, notes:null, unitPrice:formatPrice(product.price), price:total, deliveryTime:product.deliveryTime||'2-4 days', deliveryFee:product.deliveryFee||'Free', deliveryType:product.isFood?'express':'standard' } }
        };
      }
    } catch(e2) {}
    return { response: "I couldn't find that item. Please try again with a clearer description.", signals: {} };
  }
}

// ─── Build complete voice message — reads ALL order details ──────────────────
function buildFullVoiceMessage(order, context) {
  const isFood = order.category === 'food' || order.category === 'grocery';
  const parts  = [];

  if (context === 'found') {
    parts.push(`I found ${order.itemClean || order.item}.`);
    if (isFood && order.restaurantName) parts.push(`From ${order.restaurantName}`);
    else if (order.brand)               parts.push(`Brand: ${order.brand}.`);
    if (order.seller)                   parts.push(`Sold by ${order.seller}.`);
    parts.push(`on ${order.platform}.`);
    if (order.restaurantRating)         parts.push(`Restaurant rating is ${order.restaurantRating} stars.`);
    else if (order.rating)              parts.push(`Rating is ${order.rating} stars.`);
    if (order.restaurantAddress)        parts.push(`Located at ${order.restaurantAddress}.`);
    if (order.qty > 1)                  parts.push(`Quantity: ${order.qty} ${order.unit}.`);
    if (order.size)                     parts.push(`Size: ${order.size}.`);
    if (order.color)                    parts.push(`Color: ${order.color}.`);
    parts.push(`Unit price is ${order.unitPrice}.`);
    if (order.qty > 1)                  parts.push(`Total price is ${order.price}.`);
    else                                parts.push(`Price is ${order.price}.`);
    parts.push(`Delivery in ${order.deliveryTime}.`);
    parts.push(`Delivery fee: ${order.deliveryFee}.`);
    parts.push(`Please review your order and confirm.`);
  }

  else if (context === 'placed') {
    parts.push(`Order confirmed!`);
    parts.push(`Your order of ${order.item}`);
    if (isFood && order.restaurantName) parts.push(`from ${order.restaurantName}`);
    else if (order.seller)              parts.push(`from ${order.seller}`);
    parts.push(`via ${order.platform}`);
    if (order.qty > 1)                  parts.push(`for ${order.qty} ${order.unit}`);
    if (order.size)                     parts.push(`size ${order.size}`);
    if (order.color)                    parts.push(`in ${order.color}`);
    parts.push(`has been placed.`);
    parts.push(`Total amount is ${order.price}.`);
    parts.push(`Expected delivery in ${order.deliveryTime}.`);
    parts.push(`Your order ID is ${order.id}.`);
  }

  else if (context === 'updated') {
    parts.push(`Order updated!`);
    parts.push(`Your ${order.item} order has been modified.`);
    if (order.qty > 1)  parts.push(`New quantity: ${order.qty} ${order.unit}.`);
    if (order.size)     parts.push(`Size: ${order.size}.`);
    if (order.color)    parts.push(`Color: ${order.color}.`);
    parts.push(`New total is ${order.price}.`);
    parts.push(`Delivery in ${order.deliveryTime}.`);
  }

  return parts.join(' ');
}
function showDraftSlip(parsed) {
  draftOrder = {
    ...parsed,
    deliveryTime: parsed.deliveryTime || '2-4 days',
    deliveryFee:  parsed.deliveryFee  || 'Free',
    unitPrice:    parsed.unitPrice    || parsed.price || '₹299',
    qty:          parsed.qty          || 1,
    unit:         parsed.unit         || 'piece',
    size:         parsed.size         || '',
    color:        parsed.color        || '',
    notes:        parsed.notes        || '',
  };
  const d = draftOrder;
  const isFood = d.category === 'food' || d.category === 'grocery';

  const voiceMsg = buildFullVoiceMessage(d, 'found');
  showAIResponse(`Found "${d.itemClean}" on ${d.platform} — ${d.price}. Review below.`, voiceMsg);

  const sizeRow = !isFood ? `
    <div class="draft-row"><div class="draft-row-label">Size</div>
    <div class="draft-row-value" id="dv-size">${d.size||'<span class="dv-empty">Say size e.g. L, 10, XL</span>'}</div></div>` : '';
  const colorRow = !isFood ? `
    <div class="draft-row"><div class="draft-row-label">Color</div>
    <div class="draft-row-value" id="dv-color">${d.color||'<span class="dv-empty">Say color e.g. Black</span>'}</div></div>` : '';

  document.getElementById('draft-slip-area').innerHTML = `
    <div class="draft-slip">
      <div class="draft-header">
        <div>
          <div class="ai-label" style="margin-bottom:4px">Review Order</div>
          <div class="draft-title">${d.emoji||'🛒'} ${d.itemClean}</div>
          <div style="font-size:.75rem;color:var(--muted);margin-top:3px">
            ${d.platformLogo||'🛒'} ${d.platform}
            ${d.deliveryType==='express'?'<span style="font-size:.65rem;background:rgba(52,211,153,.15);color:#34d399;border:1px solid rgba(52,211,153,.3);padding:2px 7px;border-radius:99px;margin-left:6px">⚡ Express</span>':''}
          </div>
        </div>
        <div class="draft-voice-badge">🎙️ Voice editable</div>
      </div>
      <div class="draft-details">
        <div class="draft-row">
          <div class="draft-row-label">${isFood?'Qty/Plates':'Quantity'}</div>
          <div class="draft-row-value qty-control-row">
            <button class="qty-btn" onclick="draftChangeQty(-1)">−</button>
            <span class="qty-display" id="dv-qty">${d.qty}</span>
            <span class="qty-unit-lbl">${d.unit}</span>
            <button class="qty-btn" onclick="draftChangeQty(1)">+</button>
          </div>
        </div>
        ${sizeRow}${colorRow}
        <div class="draft-row"><div class="draft-row-label">Seller</div>
          <div class="draft-row-value">${d.seller||d.restaurantName||d.platform}${d.restaurantRating?` ⭐${d.restaurantRating}`:''}</div></div>
        ${d.restaurantAddress?`<div class="draft-row"><div class="draft-row-label">Location</div><div class="draft-row-value" style="font-size:.78rem">${d.restaurantAddress}</div></div>`:''}
        ${d.brand?`<div class="draft-row"><div class="draft-row-label">Brand</div><div class="draft-row-value">${d.brand}${d.rating?` ⭐${d.rating}`:''}</div></div>`:''}
        <div class="draft-row"><div class="draft-row-label">Delivery</div>
          <div class="draft-row-value" id="dv-delivery">${d.deliveryTime} <span style="font-size:.72rem;color:var(--muted)">(${d.deliveryFee})</span></div></div>
        <div class="draft-row"><div class="draft-row-label">Instructions</div>
          <div class="draft-row-value" id="dv-notes">${d.notes||'<span class="dv-empty">None</span>'}</div></div>
      </div>

      <div class="draft-total">
        <div>
          <div style="font-size:.72rem;color:var(--muted);margin-bottom:2px">Total</div>
          <div class="draft-total-amount" id="dv-total">${d.price}</div>
        </div>
        <div style="font-size:.72rem;color:var(--muted);text-align:right;line-height:1.6">
          <span id="dv-breakdown">${d.unitPrice} × ${d.qty} ${d.unit}</span><br>
          ${d.deliveryFee!=='Free'?'Delivery: '+d.deliveryFee:'Free delivery'}
        </div>
      </div>

      <div class="voice-edit-panel">
        <div class="vep-header">
          <div class="vep-title">🎙️ Speak to edit — AI Agent will update</div>
          <div class="vep-status" id="vep-status">Ready</div>
        </div>
        <div class="vep-transcript" id="vep-transcript">Tap the mic and say what to change…</div>
        <div class="vep-commands">
          <span class="vep-cmd" onclick="runDraftVoiceCmd('change quantity to 3')">"quantity 3"</span>
          <span class="vep-cmd" onclick="runDraftVoiceCmd('make it black')">"make it black"</span>
          <span class="vep-cmd" onclick="runDraftVoiceCmd('size 10')">"size 10"</span>
          <span class="vep-cmd" onclick="runDraftVoiceCmd('size extra large')">"size extra large"</span>
          <span class="vep-cmd" onclick="runDraftVoiceCmd('add note no onions')">"add note no onions"</span>
          <span class="vep-cmd" onclick="runDraftVoiceCmd('confirm order')">"confirm order"</span>
          <span class="vep-cmd" onclick="runDraftVoiceCmd('discard')">"discard"</span>
        </div>
        <button class="draft-mic-btn" id="draft-mic-btn" onclick="toggleDraftMic()">
          <span id="draft-mic-icon">🎙️</span>
          <span id="draft-mic-label">Tap to edit by voice</span>
        </button>
      </div>

      <div class="draft-actions">
        <button class="confirm-order-btn" id="confirm-order-btn" onclick="confirmDraftOrder()">✓ Confirm &amp; Place Order</button>
        <button class="discard-btn" onclick="discardDraft()">✕ Discard</button>
      </div>
    </div>`;

  document.getElementById('draft-slip-area').style.display = 'block';
  document.getElementById('draft-slip-area').scrollIntoView({behavior:'smooth',block:'nearest'});
}

// ─── Draft voice mic ──────────────────────────────────────────────────────────
function toggleDraftMic() { if (draftMicActive) stopDraftMic(); else startDraftMic(); }

function startDraftMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { showToast('Voice not supported','error'); return; }
  draftRecognition = new SR();
  draftRecognition.lang = 'en-IN'; draftRecognition.continuous = false; draftRecognition.interimResults = true;
  draftRecognition.onresult = (e) => {
    const t = Array.from(e.results).map(x=>x[0].transcript).join(' ');
    const el = document.getElementById('vep-transcript');
    if (el) el.textContent = t;
    if (e.results[e.results.length-1].isFinal) { stopDraftMic(); runDraftVoiceCmd(t); }
  };
  draftRecognition.onerror = () => stopDraftMic();
  draftRecognition.onend   = () => stopDraftMic();
  draftMicActive = true;
  _setDraftMicUI(true);
  try { draftRecognition.start(); } catch(e){}
  speak("Go ahead, what would you like to change?");
}

function stopDraftMic() {
  draftMicActive = false;
  if (draftRecognition) { try { draftRecognition.stop(); } catch(e){} }
  _setDraftMicUI(false);
}

function _setDraftMicUI(on) {
  const btn=document.getElementById('draft-mic-btn'),icon=document.getElementById('draft-mic-icon'),lbl=document.getElementById('draft-mic-label'),sts=document.getElementById('vep-status');
  if(btn)btn.classList.toggle('listening',on);
  if(icon)icon.textContent=on?'🔴':'🎙️';
  if(lbl)lbl.textContent=on?'Listening… speak now':'Tap to edit by voice';
  if(sts)sts.textContent=on?'● Listening':'Ready';
}

// ─── Draft voice command — routed through MODIFY AGENT ────────────────────────
async function runDraftVoiceCmd(text) {
  if (!draftOrder) return;
  const t = text.toLowerCase().trim();

  if (/\bconfirm\b/.test(t) && !/cancel|discard/.test(t)) { speak('Confirming your order now.'); setTimeout(confirmDraftOrder, 400); return; }
  if (/\bdiscard\b/.test(t)) { discardDraft(); return; }

  // Use MODIFY AGENT to understand what changed
  const el = document.getElementById('vep-transcript');
  if (el) el.textContent = `AI Agent processing: "${text}"…`;

  try {
    const changes = await modifyAgent(text, draftOrder);
    console.log('[Modify Agent draft]', changes);

    // Apply changes to draftOrder
    if (changes.qty    !== undefined) { draftOrder.qty   = changes.qty;   _refreshDraftField('dv-qty', changes.qty, 'qty'); }
    if (changes.size   !== undefined && changes.size !== null) { draftOrder.size  = changes.size;  _refreshDraftField('dv-size', changes.size, 'text'); }
    if (changes.color  !== undefined && changes.color !== null) { draftOrder.color = changes.color; _refreshDraftField('dv-color', changes.color, 'text'); }
    if (changes.notes  !== undefined && changes.notes !== null) { draftOrder.notes = changes.notes; _refreshDraftField('dv-notes', changes.notes, 'text'); }

    _recalcDraftTotal();
    showToast('✓ Updated by AI!');
    if (el) el.textContent = `"${text}" → Applied: ${(changes.changesDetected||[]).join(', ')||'changes applied'}`;

    const voice = changes.voiceResponse || `Done! ${(changes.changesDetected||[]).join(' and ')}.`;
    speak(voice);

  } catch(err) {
    console.error('[Modify Agent]', err);
    // Fallback to local parsing if agent fails
    _localDraftEdit(text);
  }
}

// Local fallback edit (no agent)
function _localDraftEdit(t) {
  const tl = t.toLowerCase();
  const qm = tl.match(/(?:quantity|qty|change.*to|make.*)\s+(\d+)/);
  if (qm) { const v=+qm[1]; draftOrder.qty=v; _refreshDraftField('dv-qty',v,'qty'); _recalcDraftTotal(); showToast('Qty updated'); speak(`Quantity set to ${v}`); return; }
  const COLORS=['red','blue','green','black','white','yellow','orange','pink','purple','grey','navy','brown','beige','cream','maroon','gold','silver'];
  for(const c of COLORS){ if(tl.includes(c)){ const cv=c[0].toUpperCase()+c.slice(1); draftOrder.color=cv; _refreshDraftField('dv-color',cv,'text'); showToast('Color updated'); speak(`Color set to ${cv}`); return; } }
  const sm=tl.match(/\bsize\s+([a-z0-9]+)/i);
  if(sm){ const sv=sm[1].toUpperCase(); draftOrder.size=sv; _refreshDraftField('dv-size',sv,'text'); showToast('Size updated'); speak(`Size set to ${sv}`); return; }
  showToast('Not understood — try again','error'); speak("Sorry, I didn't catch that. Try saying quantity 3, size large, or make it black.");
}

function _refreshDraftField(id, val, type) {
  const el = document.getElementById(id); if (!el) return;
  if (type==='qty') el.textContent=val;
  else el.innerHTML=val?String(val):'<span class="dv-empty">Not set</span>';
}

function _recalcDraftTotal() {
  if (!draftOrder) return;
  const total = calcTotal(draftOrder.unitPrice||draftOrder.price, draftOrder.qty||1);
  draftOrder.price = total;
  const tel=document.getElementById('dv-total'), bel=document.getElementById('dv-breakdown');
  if(tel)tel.textContent=total;
  if(bel)bel.textContent=`${draftOrder.unitPrice} × ${draftOrder.qty} ${draftOrder.unit}`;
}

function draftChangeQty(delta) {
  if (!draftOrder) return;
  const v = Math.max(1,(draftOrder.qty||1)+delta);
  draftOrder.qty=v; _refreshDraftField('dv-qty',v,'qty'); _recalcDraftTotal();
}

function discardDraft() {
  draftOrder=null; stopDraftMic();
  document.getElementById('draft-slip-area').style.display='none';
  showAIResponse('Order discarded. Tap the orb to start a new order.','Order discarded.');
}

function confirmDraftOrder() {
  if (!draftOrder) return;
  const btn=document.querySelector('.confirm-order-btn');
  if(btn){btn.disabled=true;btn.textContent='Placing order…';}
  // Read full order details before placing
  const d = draftOrder;
  const isFood = d.category === 'food' || d.category === 'grocery';
  const parts = [`Placing your order. `];
  parts.push(`${d.qty > 1 ? d.qty + ' ' + d.unit + ' of ' : ''}${d.itemClean}.`);
  if (isFood && d.restaurantName) parts.push(`From ${d.restaurantName} on ${d.platform}.`);
  else parts.push(`From ${d.seller || d.platform}.`);
  if (d.size)  parts.push(`Size ${d.size}.`);
  if (d.color) parts.push(`Color ${d.color}.`);
  parts.push(`Total ${d.price}. Delivery in ${d.deliveryTime}.`);
  showAIResponse('Placing your order now…', parts.join(' '));
  runOrderFlow(draftOrder);
}

// ═══════════════════════════════════════════════════════════════════════════════
//  ORDER FLOW
// ═══════════════════════════════════════════════════════════════════════════════
function runOrderFlow(parsed, replacingId = null) {
  const overlay = document.getElementById('processing-overlay');
  const isInstant = parsed.deliveryType === 'express';
  const stepTexts = [
    `Finding "${parsed.itemClean}"…`,
    `Connecting to ${parsed.platform}…`,
    `Verifying availability…`,
    `Placing order with ${parsed.seller||parsed.platform}…`,
    'Generating order slip…',
  ];
  stepTexts.forEach((txt,i)=>{const el=document.getElementById('step'+(i+1));if(el)el.lastChild.textContent=txt;});
  overlay.classList.add('active');
  [1,2,3,4,5].forEach(i=>{document.getElementById('step'+i).className='p-step';});
  let delay=0;
  [1,2,3,4,5].forEach((num,idx)=>{
    setTimeout(()=>{if(idx>0)document.getElementById('step'+idx).classList.add('done');document.getElementById('step'+num).classList.add('active');},delay);
    delay+=500;
  });

  setTimeout(()=>{
    document.getElementById('step5').classList.add('done');
    overlay.classList.remove('active');

    if (replacingId) {
      const old = orders.find(o=>o.id===replacingId);
      if (old) { old.status='cancelled'; old.deleted=true; }
    }

    const orderId = genId();
    const now = new Date();
    const order = {
      id:           orderId,
      item:         parsed.itemClean||parsed.item,
      emoji:        parsed.emoji||'🛒',
      qty:          parsed.qty||1,
      unit:         parsed.unit||'piece',
      size:         parsed.size||null,
      color:        parsed.color||null,
      notes:        parsed.notes||null,
      unitPrice:    parsed.unitPrice||parsed.price||'₹299',
      price:        parsed.price||'₹299',
      seller:       parsed.seller||parsed.restaurantName||parsed.platform,
      platform:     parsed.platform,
      platformColor:parsed.platformColor||'#7c6af7',
      platformLogo: parsed.platformLogo||'🛒',
      category:     parsed.category||'other',
      deliveryTime: parsed.deliveryTime||'2-4 days',
      deliveryFee:  parsed.deliveryFee||'Free',
      deliveryType: parsed.deliveryType||'standard',
      brand:        parsed.brand||null,
      rating:       parsed.rating||null,
      reviews:      parsed.reviews||null,
      restaurantName:    parsed.restaurantName||null,
      restaurantRating:  parsed.restaurantRating||null,
      restaurantAddress: parsed.restaurantAddress||null,
      replacedOrderId:   replacingId||null,
      status:       'placed',
      createdAt:    now.toISOString(),
      timeStr:      now.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}),
      dateStr:      now.toLocaleDateString(),
      deleted:      false,
    };

    orders.unshift(order);
    saveOrders();
    draftOrder=null; modifyTarget=null;
    updateOrderCount();

    const qtyLabel = order.qty>1?`${order.qty} ${order.unit} of `:'';

    if (replacingId) {
      const attrs=[order.size?`Size: ${order.size}`:'',order.color?`Color: ${order.color}`:'',order.qty>1?`Qty: ${order.qty} ${order.unit}`:''].filter(Boolean).join(', ');
      const voiceMsg = buildFullVoiceMessage(order, 'updated');
      showAIResponse(`Order updated: "${order.item}"${attrs?' — '+attrs:''}. Total: ${order.price}.`, voiceMsg);
      showToast(`✅ ${order.emoji} Order updated — ${order.price}`);
      showPage('orders');
      setTimeout(()=>{
        const card=document.getElementById('card-'+orderId);
        if(card){card.style.borderColor='rgba(52,211,153,0.6)';card.style.boxShadow='0 0 16px rgba(52,211,153,0.2)';card.scrollIntoView({behavior:'smooth',block:'nearest'});setTimeout(()=>{card.style.borderColor='';card.style.boxShadow='';},2500);}
      },300);
    } else {
      const voiceMsg = buildFullVoiceMessage(order, 'placed');
      showAIResponse(`✅ Order placed! ${qtyLabel}"${order.item}" via ${order.platform} — ${order.price}. Delivery: ${order.deliveryTime}. ID: ${orderId}`, voiceMsg);
      renderConfirmedSlip(order);
      document.getElementById('draft-slip-area').style.display='none';
      showToast(`${order.emoji} ${order.qty>1?order.qty+'× ':''}${order.item} ordered!`);
      // Add to cart with time-limited cancel window
      addToCart(order);
    }

    setTimeout(()=>{const o=orders.find(x=>x.id===orderId);if(o&&!o.deleted){o.status='preparing';saveOrders();}},isInstant?10000:15000);
    setTimeout(()=>{const o=orders.find(x=>x.id===orderId);if(o&&!o.deleted){o.status='delivered';saveOrders();renderOrders();}},isInstant?28000:50000);
  }, delay+200);
}

// ─── Confirmed slip ───────────────────────────────────────────────────────────
function renderConfirmedSlip(order) {
  const slip=document.getElementById('confirmed-slip');
  const isFood=order.category==='food'||order.category==='grocery';
  const hasQty=order.qty>1;
  const attrRow=[
    order.size ?`<div class="slip-row"><span>Size</span><strong>${order.size}</strong></div>`:'',
    order.color?`<div class="slip-row"><span>Color</span><strong>${order.color}</strong></div>`:'',
    order.notes?`<div class="slip-row"><span>Notes</span><strong>${order.notes}</strong></div>`:'',
  ].join('');
  const qtyRow=hasQty?`<div class="slip-row"><span>Quantity</span><strong>${order.qty} ${order.unit}</strong></div>`:'';
  const priceBreakdown=hasQty?`<div class="price-breakdown"><div class="pb-row"><span>Unit price</span><span>${order.unitPrice}</span></div><div class="pb-row"><span>Qty</span><span>${order.qty} × ${order.unitPrice}</span></div><div class="pb-row pb-total"><span>Total</span><span>${order.price}</span></div></div>`:'';

  slip.innerHTML=`
    <div class="slip-header">
      <div>
        <div class="ai-label" style="margin-bottom:4px">Order Confirmed</div>
        <div class="slip-title">${order.emoji} ${order.item}${hasQty?`<span class="qty-badge">× ${order.qty} ${order.unit}</span>`:''}</div>
      </div>
      <span class="slip-badge">✓ Placed</span>
    </div>
    <div class="platform-pill" style="--pc:${order.platformColor}">
      ${order.platformLogo||getPlatformLogo(order.platform)} <span>${order.platform}</span>
      ${order.deliveryType==='express'?'<span class="express-tag">⚡ Express</span>':''}
    </div>
    <div class="slip-row"><span>${isFood?'Restaurant':'Seller'}</span><strong>${order.seller||order.restaurantName||order.platform}</strong></div>
    ${order.restaurantAddress?`<div class="slip-row"><span>Location</span><strong style="font-size:.78rem">${order.restaurantAddress}</strong></div>`:''}
    ${order.brand?`<div class="slip-row"><span>Brand</span><strong>${order.brand}</strong></div>`:''}
    ${order.restaurantRating?`<div class="slip-row"><span>Rating</span><strong>⭐ ${order.restaurantRating}</strong></div>`:''}
    ${order.rating&&!order.restaurantRating?`<div class="slip-row"><span>Rating</span><strong>⭐ ${order.rating} (${order.reviews} reviews)</strong></div>`:''}
    ${attrRow}${qtyRow}
    <div class="slip-row"><span>Delivery</span><strong>${order.deliveryTime}</strong></div>
    <div class="slip-row"><span>Delivery fee</span><strong>${order.deliveryFee}</strong></div>
    ${priceBreakdown}
    <div class="slip-row total-row"><span>Total Amount</span><strong>${order.price}</strong></div>
    <div class="slip-row"><span>Order ID</span><strong class="order-id-text">${order.id}</strong></div>
    <div class="slip-row"><span>Placed at</span><strong>${order.timeStr}, ${order.dateStr}</strong></div>
    <div class="slip-actions">
      <button class="slip-btn primary" onclick="showPage('orders')">View My Orders ↗</button>
      <button class="slip-btn ghost" onclick="openModifyPanel('${order.id}')">✏️ Modify</button>
      <button class="slip-btn danger" onclick="deleteOrderById('${order.id}',true)">Cancel</button>
    </div>`;
  slip.style.display='block';
  slip.scrollIntoView({behavior:'smooth',block:'nearest'});
}

// ═══════════════════════════════════════════════════════════════════════════════
//  MODIFY PANEL — voice-only, MODIFY AGENT powered
// ═══════════════════════════════════════════════════════════════════════════════
function openModifyPanel(orderId) {
  const order=orders.find(o=>o.id===orderId);
  if(!order||order.deleted)return;
  modifyTarget=orderId;
  showPage('orders');
  document.querySelectorAll('.modify-panel').forEach(el=>el.remove());

  modState={qty:order.qty??1,unit:order.unit||'piece',size:order.size??'',color:order.color??'',unitPrice:order.unitPrice||order.price||'₹299',notes:order.notes??'',price:order.price||'₹299'};

  const isFood=order.category==='food'||order.category==='grocery';
  const sizeRow=!isFood?`<div class="mod-row"><div class="mod-row-label">Size</div><div class="mod-row-value" id="mv-size">${modState.size||'<span class="dv-empty">Not set</span>'}</div></div>`:'';
  const colorRow=!isFood?`<div class="mod-row"><div class="mod-row-label">Color</div><div class="mod-row-value" id="mv-color">${modState.color||'<span class="dv-empty">Not set</span>'}</div></div>`:'';

  const panel=document.createElement('div');
  panel.className='modify-panel'; panel.id='modify-'+orderId;
  panel.innerHTML=`
    <div class="mod-header">
      <div>
        <div style="font-size:.68rem;color:var(--amber);letter-spacing:.5px;text-transform:uppercase;margin-bottom:2px">Modifying Order</div>
        <div style="font-size:.95rem;font-weight:600">${order.emoji} ${order.item}</div>
        <div style="font-size:.72rem;color:var(--muted);margin-top:2px">${order.platformLogo||getPlatformLogo(order.platform)} ${order.platform} · ${order.seller||order.platform}</div>
      </div>
      <button class="mod-close" onclick="closeModifyPanel()">✕</button>
    </div>
    <div class="mod-details">
      <div class="mod-row"><div class="mod-row-label">Quantity</div>
        <div class="mod-row-value qty-control-row">
          <button class="qty-btn" onclick="modChangeQty(-1)">−</button>
          <span class="qty-display" id="mv-qty">${modState.qty}</span>
          <span class="qty-unit-lbl">${modState.unit}</span>
          <button class="qty-btn" onclick="modChangeQty(1)">+</button>
        </div></div>
      ${sizeRow}${colorRow}
      <div class="mod-row"><div class="mod-row-label">Unit Price</div><div class="mod-row-value" id="mv-unitprice">${modState.unitPrice}</div></div>
      <div class="mod-row"><div class="mod-row-label">Instructions</div><div class="mod-row-value" id="mv-notes">${modState.notes||'<span class="dv-empty">None</span>'}</div></div>
    </div>
    <div class="mod-total-row">
      <span>New Total</span>
      <div><strong id="mv-total">${modState.price}</strong>
      <div style="font-size:.68rem;color:var(--muted);margin-top:2px" id="mv-breakdown">${modState.unitPrice} × ${modState.qty} ${modState.unit}</div></div>
    </div>
    <div class="voice-edit-panel" style="margin-top:12px">
      <div class="vep-header">
        <div class="vep-title">🎙️ Modify Agent — speak to change</div>
        <div class="vep-status" id="mvep-status">Ready</div>
      </div>
      <div class="vep-transcript" id="mvep-transcript">Tap mic and say what to change…</div>
      <div class="vep-commands">
        <span class="vep-cmd" onclick="runModVoiceCmd('quantity 3')">"quantity 3"</span>
        <span class="vep-cmd" onclick="runModVoiceCmd('size 10')">"size 10"</span>
        <span class="vep-cmd" onclick="runModVoiceCmd('make it black')">"make it black"</span>
        <span class="vep-cmd" onclick="runModVoiceCmd('size extra large')">"size extra large"</span>
        <span class="vep-cmd" onclick="runModVoiceCmd('add note gift wrap')">"add note gift wrap"</span>
        <span class="vep-cmd" onclick="runModVoiceCmd('confirm changes')">"confirm changes"</span>
        <span class="vep-cmd" onclick="runModVoiceCmd('cancel')">"cancel"</span>
      </div>
      <button class="draft-mic-btn" id="mod-mic-btn" onclick="toggleModMic()">
        <span id="mod-mic-icon">🎙️</span>
        <span id="mod-mic-label">Tap to modify by voice</span>
      </button>
    </div>
    <div class="mod-save-bar" id="mod-save-bar">
      <div class="mod-save-left">
        <div class="mod-save-label">Changes made</div>
        <div class="mod-changes-summary" id="mod-changes-summary">No changes yet</div>
      </div>
      <div class="mod-save-actions">
        <button class="mod-save-btn" id="mod-save-btn" onclick="applyModify('${orderId}')" disabled>💾 Save Changes</button>
        <button class="mod-discard-btn" onclick="closeModifyPanel()">✕</button>
      </div>
    </div>`;

  const card=document.getElementById('card-'+orderId);
  if(card) card.after(panel); else document.getElementById('orders-list').prepend(panel);
  panel.scrollIntoView({behavior:'smooth',block:'nearest'});
  speak(`Modify panel opened for ${order.item}. Tap the mic and tell me what to change.`);
}

// ─── Modify mic ───────────────────────────────────────────────────────────────
function toggleModMic(){ if(modMicActive) stopModMic(); else startModMic(); }

function startModMic(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){showToast('Voice not supported','error');return;}
  modRecognition=new SR(); modRecognition.lang='en-IN'; modRecognition.continuous=false; modRecognition.interimResults=true;
  modRecognition.onresult=(e)=>{
    const t=Array.from(e.results).map(x=>x[0].transcript).join(' ');
    const el=document.getElementById('mvep-transcript'); if(el)el.textContent=t;
    if(e.results[e.results.length-1].isFinal){stopModMic();runModVoiceCmd(t);}
  };
  modRecognition.onerror=()=>stopModMic(); modRecognition.onend=()=>stopModMic();
  modMicActive=true; _setModMicUI(true);
  try{modRecognition.start();}catch(e){}
  speak("Go ahead, what would you like to change?");
}

function stopModMic(){
  modMicActive=false;
  if(modRecognition){try{modRecognition.stop();}catch(e){}}
  _setModMicUI(false);
}

function _setModMicUI(on){
  const btn=document.getElementById('mod-mic-btn'),icon=document.getElementById('mod-mic-icon'),lbl=document.getElementById('mod-mic-label'),sts=document.getElementById('mvep-status');
  if(btn)btn.classList.toggle('listening',on);
  if(icon)icon.textContent=on?'🔴':'🎙️';
  if(lbl)lbl.textContent=on?'Listening… speak now':'Tap to modify by voice';
  if(sts)sts.textContent=on?'● Listening':'Ready';
}

// ─── Modify voice command — MODIFY AGENT powered ──────────────────────────────
async function runModVoiceCmd(text) {
  const t = text.toLowerCase().trim();

  if(/\b(confirm|save|yes|done|apply)\b/.test(t)&&!/cancel/.test(t)){speak('Saving changes now.');setTimeout(()=>applyModify(modifyTarget),400);return;}
  if(/\b(cancel|close|discard)\b/.test(t)){speak('Modification cancelled.');closeModifyPanel();return;}

  const el=document.getElementById('mvep-transcript');
  if(el) el.textContent=`AI Agent processing: "${text}"…`;

  const orderId=modifyTarget;
  const orig=orders.find(o=>o.id===orderId);
  if(!orig)return;

  try {
    const changes=await modifyAgent(text,{...orig,...modState});
    console.log('[Modify Agent panel]',changes);

    if(changes.qty!==undefined){modState.qty=changes.qty;_refreshModField('mv-qty',changes.qty,'qty');}
    if(changes.size!==undefined&&changes.size!==null){modState.size=changes.size;_refreshModField('mv-size',changes.size,'text');}
    if(changes.color!==undefined&&changes.color!==null){modState.color=changes.color;_refreshModField('mv-color',changes.color,'text');}
    if(changes.notes!==undefined&&changes.notes!==null){modState.notes=changes.notes;_refreshModField('mv-notes',changes.notes,'text');}

    _recalcModTotal();
    _refreshSaveBar();
    showToast('✓ Updated by AI!');
    if(el)el.textContent=`"${text}" → ${(changes.changesDetected||[]).join(', ')||'changes applied'}`;
    speak(changes.voiceResponse||'Changes applied.');

  } catch(err) {
    console.error('[Modify Agent]',err);
    // Local fallback
    _localModEdit(t);
  }
}

function _localModEdit(t){
  const qm=t.match(/(?:quantity|qty)\s+(\d+)/);
  if(qm){const v=+qm[1];modState.qty=v;_refreshModField('mv-qty',v,'qty');_recalcModTotal();_refreshSaveBar();showToast('Qty updated');speak(`Quantity set to ${v}`);return;}
  const COLORS=['red','blue','green','black','white','yellow','orange','pink','purple','grey','navy','brown'];
  for(const c of COLORS){if(t.includes(c)){const cv=c[0].toUpperCase()+c.slice(1);modState.color=cv;_refreshModField('mv-color',cv,'text');_recalcModTotal();_refreshSaveBar();showToast('Color updated');speak(`Color set to ${cv}`);return;}}
  const sm=t.match(/\bsize\s+([a-z0-9]+)/i);
  if(sm){const sv=sm[1].toUpperCase();modState.size=sv;_refreshModField('mv-size',sv,'text');_recalcModTotal();_refreshSaveBar();showToast('Size updated');speak(`Size set to ${sv}`);return;}
  showToast('Not understood','error'); speak("I didn't catch that. Try: quantity 3, size large, or make it black.");
}

function _refreshModField(id,val,type){const el=document.getElementById(id);if(!el)return;if(type==='qty')el.textContent=val;else el.innerHTML=val?String(val):'<span class="dv-empty">Not set</span>';}

function _recalcModTotal(){
  const total=calcTotal(modState.unitPrice,modState.qty);
  modState.price=total;
  const tel=document.getElementById('mv-total'),bel=document.getElementById('mv-breakdown');
  if(tel)tel.textContent=total; if(bel)bel.textContent=`${modState.unitPrice} × ${modState.qty} ${modState.unit}`;
}

function _refreshSaveBar(){
  const orderId=modifyTarget; if(!orderId)return;
  const orig=orders.find(o=>o.id===orderId); if(!orig)return;
  const norm=v=>(v===null||v===undefined)?'':String(v).trim();
  const changes=[];
  if((modState.qty||1)!==(orig.qty||1))changes.push(`Qty: ${orig.qty||1}→<b>${modState.qty} ${modState.unit}</b>`);
  if(modState.size!==''&&norm(modState.size)!==norm(orig.size))changes.push(`Size: ${norm(orig.size)||'—'}→<b>${norm(modState.size)}</b>`);
  if(modState.color!==''&&norm(modState.color)!==norm(orig.color))changes.push(`Color: ${norm(orig.color)||'—'}→<b>${norm(modState.color)}</b>`);
  if(modState.notes!==''&&norm(modState.notes)!==norm(orig.notes))changes.push(`Notes: <b>${norm(modState.notes)}</b>`);
  const newTotal=calcTotal(modState.unitPrice||orig.unitPrice||orig.price,modState.qty||orig.qty||1);
  if(newTotal!==orig.price)changes.push(`Total: ${orig.price}→<b>${newTotal}</b>`);
  const summaryEl=document.getElementById('mod-changes-summary'),saveBtn=document.getElementById('mod-save-btn');
  if(changes.length===0){if(summaryEl)summaryEl.innerHTML='No changes yet';if(saveBtn){saveBtn.disabled=true;saveBtn.classList.remove('has-changes');}}
  else{if(summaryEl)summaryEl.innerHTML=changes.join(' · ');if(saveBtn){saveBtn.disabled=false;saveBtn.classList.add('has-changes');}}
}

function modChangeQty(delta){
  const v=Math.max(1,(modState.qty||1)+delta);
  modState.qty=v; _refreshModField('mv-qty',v,'qty'); _recalcModTotal(); _refreshSaveBar();
}

function closeModifyPanel(){
  stopModMic();
  document.querySelectorAll('.modify-panel').forEach(el=>el.remove());
  modifyTarget=null; modState={};
}

function applyModify(orderId){
  const order=orders.find(o=>o.id===orderId); if(!order)return;
  const qty=Number(modState.qty)||order.qty||1;
  const unit=modState.unit||order.unit||'piece';
  const size=modState.size!==''?modState.size:(order.size||null);
  const color=modState.color!==''?modState.color:(order.color||null);
  const notes=modState.notes!==''?modState.notes:(order.notes||null);
  const unitPrice=modState.unitPrice||order.unitPrice||order.price||'₹299';
  const total=calcTotal(unitPrice,qty);
  const newParsed={...order,itemClean:order.item,qty,unit,size,color,notes,unitPrice,price:total,deliveryTime:order.deliveryTime||'2-4 days',deliveryFee:order.deliveryFee||'Free',deliveryType:order.deliveryType||'standard'};
  closeModifyPanel();
  runOrderFlow(newParsed,orderId);
  speak(`Updating your order. New total is ${total}.`);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getPlatformLogo(platform){
  const m={'Swiggy':'🟠','Zomato':'🔴',"Domino's":'🔵','Amazon':'🟡','Flipkart':'🔷','Myntra':'🩷','Ajio':'🟣','Blinkit':'🟡','Zepto':'🟣','1mg':'💊','Nykaa':'🌸','Decathlon':'🏅','Pepperfry':'🛋️'};
  return m[platform]||'🛒';
}

// ─── Delete ───────────────────────────────────────────────────────────────────
function deleteOrderById(id,withVoice=false){
  const o=orders.find(x=>x.id===id); if(!o)return;
  o.deleted=true; o.status='cancelled'; saveOrders();
  const slip=document.getElementById('confirmed-slip'); if(slip)slip.style.display='none';
  showToast(`🗑️ "${o.item}" cancelled`,'error');
  showAIResponse(`"${o.item}" has been cancelled.`,withVoice?`Your order of ${o.item} has been cancelled.`:null);
  updateOrderCount(); renderOrders();
  const ordersPage=document.getElementById('page-orders');
  if(!ordersPage||!ordersPage.classList.contains('active')) showPage('orders');
}

// ─── Order count ──────────────────────────────────────────────────────────────
function updateOrderCount(){
  const n=orders.filter(o=>!o.deleted).length;
  const el=document.getElementById('order-count'); if(el)el.textContent=n>0?n:'';
}

// ─── Find order by text ───────────────────────────────────────────────────────
function findOrderInText(lower){
  const stripped=lower.replace(/\b(delete|cancel|remove|stop|order|my|the|an|a|of|please)\b/g,'').trim();
  if(!stripped)return null;
  let best=0,bestOrder=null;
  for(const o of orders){
    if(o.deleted)continue;
    const il=o.item.toLowerCase(); let score=0;
    if(lower.includes(il))score+=il.length*3;
    const qw=stripped.split(/\s+/).filter(w=>w.length>2);
    const iw=il.split(/\s+/).filter(w=>w.length>2);
    for(const q of qw)for(const i of iw){if(i===q){score+=q.length*2;break;}if(i.startsWith(q)&&q.length>=3){score+=q.length;break;}}
    if(score>best){best=score;bestOrder=o;}
  }
  return best>=3?bestOrder:null;
}

// ─── Render orders ────────────────────────────────────────────────────────────
function filterOrders(f,btn){
  currentFilter=f;
  document.querySelectorAll('.filter-tab').forEach(t=>t.classList.remove('active'));
  btn.classList.add('active'); renderOrders();
}

function renderOrders(){
  const list=document.getElementById('orders-list'),empty=document.getElementById('empty-state');
  let filtered=orders.filter(o=>!o.deleted);
  if(currentFilter==='active')filtered=filtered.filter(o=>o.status!=='delivered'&&o.status!=='cancelled');
  if(currentFilter==='delivered')filtered=filtered.filter(o=>o.status==='delivered');
  if(!filtered.length){list.innerHTML='';empty.style.display='block';return;}
  empty.style.display='none';
  const SL={placed:'Placed',preparing:'Preparing',delivered:'Delivered',cancelled:'Cancelled'};
  const TL=['Placed','Preparing','Out for Delivery','Delivered'];
  list.innerHTML=filtered.map(o=>{
    const si=o.status==='placed'?0:o.status==='preparing'?1:o.status==='delivered'?3:-1;
    const tl=TL.map((s,i)=>`<div class="tl-step"><div class="tl-dot ${i<si?'done':i===si?'current':''}"></div><div class="tl-label ${i<si?'done':i===si?'current':''}">${s}</div></div>`).join('');
    const attrs=[o.size?`<span class="attr-tag">📐 ${o.size}</span>`:'',o.color?`<span class="attr-tag">🎨 ${o.color}</span>`:'',o.notes?`<span class="attr-tag">📝 ${o.notes}</span>`:''].filter(Boolean).join('');
    return `<div class="order-card" id="card-${o.id}">
      <div class="order-main">
        <div class="order-emoji">${o.emoji||'🛒'}</div>
        <div class="order-info">
          <div class="order-name">${o.item}${o.qty>1?`<span class="qty-badge-sm">× ${o.qty} ${o.unit}</span>`:''}</div>
          <div class="order-meta"><span style="color:${o.platformColor||'var(--accent)'};">${o.platformLogo||getPlatformLogo(o.platform)} ${o.platform}</span> · ${o.seller||o.platform} · ${o.timeStr} ${o.dateStr}</div>
          ${attrs?`<div class="order-attrs">${attrs}</div>`:''}
        </div>
      </div>
      <div class="order-right">
        <span class="order-status status-${o.status}">${SL[o.status]||o.status}</span>
        <span class="order-price">${o.price}</span>
        ${o.qty>1?`<span style="font-size:.68rem;color:var(--muted)">${o.unitPrice} × ${o.qty}</span>`:''}
      </div>
      ${si>=0?`<div class="order-timeline">${tl}</div>`:''}
      <div class="order-actions">
        <button class="order-action-btn" title="Order ID">📋 ${o.id}</button>
        <button class="order-action-btn">🚚 ${o.deliveryTime||''}</button>
        ${o.status!=='delivered'&&o.status!=='cancelled'?`
          <button class="order-action-btn modify" onclick="openModifyPanel('${o.id}')">✏️ Modify</button>
          <button class="order-action-btn delete" onclick="deleteOrderById('${o.id}',false)">🗑️ Cancel</button>`:''
        }
      </div>
    </div>`;
  }).join('');
}

// ═══════════════════════════════════════════════════════════════════════════════
//  MENU SYSTEM — triggered by broad category phrases
//  "I want to order food" / "show me electronics" / "I want to shop"
// ═══════════════════════════════════════════════════════════════════════════════

const MENU_TRIGGERS = {
  food: {
    keywords: [/\b(food|eat|hungry|restaurant|meal|dosa|biryani|pizza|burger|lunch|dinner|breakfast|snack|order food|want food|want to eat)\b/i],
    platforms: ['swiggy','zomato','dominos'],
    label: 'Food & Restaurants',
    emoji: '🍽️',
    voiceIntro: 'Here is the food menu. I will read out all available restaurants and dishes.',
  },
  grocery: {
    keywords: [/\b(grocery|groceries|milk|bread|vegetables|fruits|daily|essentials|supermarket|kirana)\b/i],
    platforms: ['blinkit','zepto'],
    label: 'Groceries & Daily Essentials',
    emoji: '🛒',
    voiceIntro: 'Here is the grocery menu from Blinkit and Zepto.',
  },
  electronics: {
    keywords: [/\b(electronics|gadget|phone|mobile|laptop|earphone|headphone|charger|speaker|tv|camera|tablet|want to buy electronics|shop electronics)\b/i],
    platforms: ['amazon','flipkart'],
    label: 'Electronics & Gadgets',
    emoji: '📱',
    voiceIntro: 'Here are the available electronics from Amazon and Flipkart.',
  },
  fashion: {
    keywords: [/\b(fashion|clothes|clothing|shirt|shoes|jeans|kurta|dress|wear|shop clothes|want to buy clothes|apparel)\b/i],
    platforms: ['myntra','ajio'],
    label: 'Fashion & Clothing',
    emoji: '👗',
    voiceIntro: 'Here is the fashion and clothing menu from Myntra and Ajio.',
  },
  medicine: {
    keywords: [/\b(medicine|pharmacy|tablet|capsule|paracetamol|vitamin|health|medical|drug|1mg|pharma)\b/i],
    platforms: ['onemg'],
    label: 'Medicines & Health',
    emoji: '💊',
    voiceIntro: 'Here are the available medicines and health products.',
  },
  beauty: {
    keywords: [/\b(beauty|makeup|cosmetic|lipstick|skincare|moisturizer|sunscreen|nykaa|foundation|kajal)\b/i],
    platforms: ['nykaa'],
    label: 'Beauty & Cosmetics',
    emoji: '🌸',
    voiceIntro: 'Here are the beauty and cosmetics products from Nykaa.',
  },
  sports: {
    keywords: [/\b(sports|fitness|gym|yoga|cricket|football|badminton|cycle|dumbbell|decathlon|workout)\b/i],
    platforms: ['decathlon','amazon'],
    label: 'Sports & Fitness',
    emoji: '🏅',
    voiceIntro: 'Here are the sports and fitness products.',
  },
  furniture: {
    keywords: [/\b(furniture|sofa|chair|table|bed|wardrobe|shelf|home decor|pepperfry|interior)\b/i],
    platforms: ['pepperfry','amazon'],
    label: 'Furniture & Home',
    emoji: '🛋️',
    voiceIntro: 'Here are the furniture and home products.',
  },
};

// Platform website URLs for display
const PLATFORM_URLS = {
  swiggy:    'www.swiggy.com',
  zomato:    'www.zomato.com',
  dominos:   'www.dominos.co.in',
  amazon:    'www.amazon.in',
  flipkart:  'www.flipkart.com',
  myntra:    'www.myntra.com',
  ajio:      'www.ajio.com',
  blinkit:   'blinkit.com',
  zepto:     'www.zeptonow.com',
  onemg:     'www.1mg.com',
  nykaa:     'www.nykaa.com',
  decathlon: 'www.decathlon.in',
  pepperfry: 'www.pepperfry.com',
};

// Detect if user wants to browse a category
function detectMenuIntent(text) {
  const t = text.toLowerCase();
  for (const [category, config] of Object.entries(MENU_TRIGGERS)) {
    if (config.keywords.some(re => re.test(t))) {
      return category;
    }
  }
  return null;
}

// Build and show the full menu — item-by-item TTS, voice-selectable, pauseable
function showCategoryMenu(category) {
  const config = MENU_TRIGGERS[category];
  if (!config) return;
  const menuArea = document.getElementById('menu-area');
  if (!menuArea) return;

  stopSpeaking();

  // Build sentence queue for TTS — one sentence per item so user can interrupt
  const sentences = [];
  sentences.push(`${config.label} menu. Say the name of any item to order it, or tap the card.`);

  let html = `
    <div class="menu-panel">
      <div class="menu-panel-header">
        <div>
          <div class="ai-label" style="margin-bottom:4px">${config.emoji} ${config.label}</div>
          <div class="menu-listen-hint">🎙️ Say any item name to order · Tap card to order · Say "stop" to pause</div>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <button class="menu-mic-btn" id="menu-mic-btn" onclick="startMenuVoiceSelect('${category}')">🎙️ Voice Select</button>
          <button class="menu-close-btn" onclick="closeMenu()">✕</button>
        </div>
      </div>`;

  for (const platformKey of config.platforms) {
    const platform = PLATFORM_METADATA[platformKey];
    if (!platform) continue;
    const url = PLATFORM_URLS[platformKey] || '';

    sentences.push(`${platform.name}. Website: ${url}.`);

    html += `
      <div class="menu-platform-section">
        <div class="menu-platform-header">
          <span class="menu-platform-logo">${platform.logo}</span>
          <span class="menu-platform-name">${platform.name}</span>
          <span class="menu-platform-url">🌐 ${url}</span>
        </div>`;

    // Food — restaurants + items
    for (const restaurant of (platform.restaurants || [])) {
      sentences.push(`${restaurant.name}. Rating ${restaurant.rating} stars. ${restaurant.address}. Delivery in ${restaurant.deliveryTime}. Fee ${restaurant.deliveryFee}.`);

      html += `
        <div class="menu-restaurant">
          <div class="menu-restaurant-header">
            <div class="menu-restaurant-name">${restaurant.name}
              <span style="font-size:.72rem;font-weight:400;color:var(--muted);margin-left:8px">⭐${restaurant.rating} · 🚚 ${restaurant.deliveryTime} · ${restaurant.deliveryFee}</span>
            </div>
            <div class="menu-restaurant-meta">📍 ${restaurant.address}</div>
          </div>
          <div class="menu-items-grid">`;

      for (const item of (restaurant.menu || [])) {
        const price = formatPrice(item.price);
        sentences.push(`${item.name}, ${price}.`);
        html += `
          <div class="menu-item-card" id="mic-${item.id}" onclick="orderFromMenu('${item.name}','${platform.name}')">
            <div class="menu-item-emoji">${item.emoji || '🍽️'}</div>
            <div class="menu-item-name">${item.name}</div>
            <div class="menu-item-price">${price}</div>
            <button class="menu-item-btn">+ Order</button>
          </div>`;
      }
      html += `</div></div>`;
    }

    // Products
    if ((platform.products || []).length > 0) {
      html += `<div class="menu-items-grid">`;
      for (const product of platform.products) {
        const price = formatPrice(product.price);
        sentences.push(`${product.name} by ${product.brand || platform.name}. Price ${price}. Rating ${product.rating || 'N/A'}. Delivery ${product.delivery || product.deliveryTime || ''}.`);
        html += `
          <div class="menu-item-card" onclick="orderFromMenu('${product.name}','${platform.name}')">
            <div class="menu-item-emoji">${product.emoji || '🛒'}</div>
            <div class="menu-item-name">${product.name}</div>
            <div style="font-size:.68rem;color:var(--muted);margin-bottom:3px">${product.brand||''} · ⭐${product.rating||''}</div>
            <div class="menu-item-price">${price}</div>
            <button class="menu-item-btn">+ Order</button>
          </div>`;
      }
      html += `</div>`;
    }
    html += `</div>`;
  }
  html += `</div>`;

  menuArea.innerHTML = html;
  menuArea.style.display = 'block';
  menuArea.scrollIntoView({ behavior:'smooth', block:'start' });

  // Silent display — only speak a short prompt, NOT the whole menu
  const prompt = `${config.label} menu is open. Just say the name of any item you want.`;
  showAIResponse(
    `${config.emoji} ${config.label} — ${sentences.length - 1} items available. Say any item name to select.`,
    prompt  // only this short sentence is spoken — NOT the full menu
  );
}

// Order directly from menu card
function orderFromMenu(itemName, platformName) {
  stopSpeaking();
  closeMenu();
  const query = `I want ${itemName} from ${platformName}`;
  document.getElementById('transcript-box').textContent = query;
  document.getElementById('transcript-box').classList.add('active');
  handleInput(query);
}

// Voice select from menu — user speaks item name, system finds and orders it
let menuVoiceRecognition = null;
function startMenuVoiceSelect(category) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { showToast('Voice not supported','error'); return; }

  stopSpeaking(); // stop reading so user can speak

  const btn = document.getElementById('menu-mic-btn');
  if (btn) { btn.textContent = '🔴 Listening…'; btn.style.background = 'rgba(248,113,113,.15)'; btn.style.borderColor = 'rgba(248,113,113,.4)'; }

  menuVoiceRecognition = new SR();
  menuVoiceRecognition.lang = 'en-IN';
  menuVoiceRecognition.continuous = false;
  menuVoiceRecognition.interimResults = false;

  menuVoiceRecognition.onresult = (e) => {
    const said = e.results[0][0].transcript.trim();
    if (btn) { btn.textContent = '🎙️ Voice Select'; btn.style.background = ''; btn.style.borderColor = ''; }

    // "stop" or "pause" → stop reading
    if (/\b(stop|pause|quiet|enough)\b/i.test(said)) { stopSpeaking(); showToast('Stopped'); return; }

    // Find best matching item from the category platforms
    const config = MENU_TRIGGERS[category];
    let bestMatch = null, bestScore = 0;
    const saidLower = said.toLowerCase();

    for (const pk of (config?.platforms || [])) {
      const pd = PLATFORM_METADATA[pk];
      if (!pd) continue;
      for (const r of (pd.restaurants || [])) {
        for (const item of (r.menu || [])) {
          const score = _menuMatchScore(saidLower, item.name.toLowerCase());
          if (score > bestScore) { bestScore = score; bestMatch = { name: item.name, platform: pd.name }; }
        }
      }
      for (const p of (pd.products || [])) {
        const score = _menuMatchScore(saidLower, p.name.toLowerCase());
        if (score > bestScore) { bestScore = score; bestMatch = { name: p.name, platform: pd.name }; }
      }
    }

    if (bestMatch && bestScore >= 2) {
      speak(`Got it. Ordering ${bestMatch.name} from ${bestMatch.platform}.`);
      setTimeout(() => orderFromMenu(bestMatch.name, bestMatch.platform), 800);
    } else {
      speak(`Sorry, I didn't find "${said}" in the menu. Please try again.`);
      showToast(`Not found: "${said}"`, 'error');
    }
  };

  menuVoiceRecognition.onerror = () => {
    if (btn) { btn.textContent = '🎙️ Voice Select'; btn.style.background = ''; btn.style.borderColor = ''; }
  };
  menuVoiceRecognition.onend = () => {
    if (btn) { btn.textContent = '🎙️ Voice Select'; btn.style.background = ''; btn.style.borderColor = ''; }
  };

  speak('Go ahead, say the item name.');
  try { menuVoiceRecognition.start(); } catch(e){}
}

function _menuMatchScore(said, itemName) {
  if (itemName.includes(said) || said.includes(itemName)) return 10;
  let score = 0;
  const sWords = said.split(/\s+/).filter(w => w.length > 2);
  const iWords = itemName.split(/\s+/).filter(w => w.length > 2);
  for (const sw of sWords) for (const iw of iWords) {
    if (iw === sw) score += 3;
    else if (iw.startsWith(sw) || sw.startsWith(iw)) score += 1;
  }
  return score;
}

function closeMenu() {
  stopSpeaking();
  if (menuVoiceRecognition) { try { menuVoiceRecognition.stop(); } catch(e){} }
  const menuArea = document.getElementById('menu-area');
  if (menuArea) { menuArea.innerHTML = ''; menuArea.style.display = 'none'; }
}

// ═══════════════════════════════════════════════════════════════════════════════
//  CART SYSTEM — with time-limited cancellation window
// ═══════════════════════════════════════════════════════════════════════════════

const CANCEL_WINDOW_SECS = 30;  // 30 seconds to cancel after placing
let cartTimers = {};             // orderId → countdown timer

// Called after every order is placed — shows in cart + starts cancel countdown
function addToCart(order) {
  const cartArea = document.getElementById('cart-area');
  if (!cartArea) return;

  cartArea.style.display = 'block';
  cartArea.scrollIntoView({ behavior:'smooth', block:'nearest' });

  // Remove old card for this order if exists
  const old = document.getElementById('cart-item-'+order.id);
  if (old) old.remove();

  // Build cart card
  const card = document.createElement('div');
  card.className = 'cart-item-card';
  card.id = 'cart-item-'+order.id;

  const isFood = order.category === 'food' || order.category === 'grocery';
  const attrs = [
    order.qty > 1 ? `${order.qty} ${order.unit}` : '',
    order.size  || '',
    order.color || '',
  ].filter(Boolean).join(' · ');

  card.innerHTML = `
    <div class="cart-item-main">
      <div class="cart-item-emoji">${order.emoji}</div>
      <div class="cart-item-info">
        <div class="cart-item-name">${order.item}${attrs?`<span class="cart-attrs">${attrs}</span>`:''}</div>
        <div class="cart-item-meta">
          ${order.platformLogo||''} ${order.platform} · ${isFood?order.restaurantName||order.seller:order.seller||order.brand||order.platform}
          ${order.restaurantAddress ? ` · 📍 ${order.restaurantAddress}` : ''}
        </div>
        <div class="cart-item-meta">🚚 ${order.deliveryTime} · Fee: ${order.deliveryFee}</div>
        ${order.restaurantRating ? `<div class="cart-item-meta">⭐ ${order.restaurantRating}</div>` : ''}
        ${order.rating ? `<div class="cart-item-meta">⭐ ${order.rating} (${order.reviews||''} reviews)</div>` : ''}
      </div>
      <div class="cart-item-right">
        <div class="cart-item-price">${order.price}</div>
        <div class="cart-item-id">${order.id}</div>
      </div>
    </div>
    <div class="cart-cancel-bar" id="cart-cancel-bar-${order.id}">
      <div class="cart-cancel-msg">
        ⏱️ Cancel within <strong id="cart-timer-${order.id}">${CANCEL_WINDOW_SECS}s</strong>
      </div>
      <button class="cart-cancel-btn" onclick="cancelFromCart('${order.id}')">✕ Cancel Order</button>
    </div>
    <div class="cart-confirmed-bar" id="cart-confirmed-bar-${order.id}" style="display:none">
      ✅ Order confirmed — being prepared
    </div>`;

  // Prepend (newest first)
  const existing = cartArea.querySelector('.cart-list');
  if (existing) existing.prepend(card);
  else {
    const list = document.createElement('div');
    list.className = 'cart-list';
    list.appendChild(card);
    cartArea.appendChild(list);
  }

  // Start countdown + show deadline time
  const deadline = new Date(Date.now() + CANCEL_WINDOW_SECS * 1000);
  const deadlineStr = deadline.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const cancelMsgEl = card.querySelector('.cart-cancel-msg');
  if (cancelMsgEl) cancelMsgEl.innerHTML = `⏱️ Say <strong>"cancel ${order.item}"</strong> before <strong>${deadlineStr}</strong>`;

  let remaining = CANCEL_WINDOW_SECS;
  cartTimers[order.id] = setInterval(() => {
    remaining--;
    const timerEl = document.getElementById('cart-timer-'+order.id);
    if (timerEl) timerEl.textContent = remaining + 's';
    if (remaining <= 0) {
      clearInterval(cartTimers[order.id]);
      delete cartTimers[order.id];
      convState = 'idle'; // cancel window expired — reset state
      const cancelBar    = document.getElementById('cart-cancel-bar-'+order.id);
      const confirmedBar = document.getElementById('cart-confirmed-bar-'+order.id);
      if (cancelBar)    cancelBar.style.display    = 'none';
      if (confirmedBar) confirmedBar.style.display = 'flex';
      // Speak that window expired
      speak(`${order.item} order is now confirmed. Cancel window has closed.`);
    }
  }, 1000);

  // Read full confirmation aloud sentence by sentence
  const sentences = buildCartVoiceSentences(order);
  showAIResponse(
    `✅ Added to cart: ${order.item} — ${order.price}. Cancel before ${deadlineStr} by saying "cancel ${order.item}".`,
    null
  );
  setTimeout(() => speakQueue(sentences), 300);
}

// Build cart confirmation as sentence array for speakQueue
function buildCartVoiceSentences(order) {
  const isFood = order.category === 'food' || order.category === 'grocery';
  const s = [];

  // Calculate cancel deadline time
  const deadline = new Date(Date.now() + CANCEL_WINDOW_SECS * 1000);
  const deadlineStr = deadline.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  s.push('Order confirmed and added to cart.');
  s.push(`Item: ${order.item}.`);
  if (isFood && order.restaurantName) s.push(`Restaurant: ${order.restaurantName}.`);
  else if (order.brand)               s.push(`Brand: ${order.brand}.`);
  if (order.seller)                   s.push(`Sold by ${order.seller}.`);
  s.push(`Platform: ${order.platform}.`);
  if (order.restaurantAddress)        s.push(`Location: ${order.restaurantAddress}.`);
  if (order.restaurantRating)         s.push(`Rating: ${order.restaurantRating} stars.`);
  else if (order.rating)              s.push(`Rating: ${order.rating} stars.`);
  if (order.qty > 1)                  s.push(`Quantity: ${order.qty} ${order.unit}.`);
  if (order.size)                     s.push(`Size: ${order.size}.`);
  if (order.color)                    s.push(`Color: ${order.color}.`);
  if (order.notes)                    s.push(`Note: ${order.notes}.`);
  s.push(`Total amount: ${order.price}.`);
  s.push(`Delivery in ${order.deliveryTime}.`);
  s.push(`Delivery fee: ${order.deliveryFee}.`);
  s.push(`Order ID: ${order.id}.`);
  s.push(`You can cancel this order until ${deadlineStr}. Just say cancel ${order.item} to cancel.`);
  return s;
}

// Cancel from cart within time window
function cancelFromCart(orderId) {
  if (cartTimers[orderId]) {
    clearInterval(cartTimers[orderId]);
    delete cartTimers[orderId];
  }
  const card = document.getElementById('cart-item-'+orderId);
  if (card) {
    card.style.opacity = '0.4';
    card.style.transition = 'opacity .3s';
    setTimeout(() => card.remove(), 400);
  }
  deleteOrderById(orderId, false);
  speak('Order cancelled successfully.');
  showToast('Order cancelled', 'error');
}

// Voice cancel from cart — say "cancel order" or "cancel [item name]"
function voiceCancelFromCart(text) {
  const lower = text.toLowerCase();
  // Find matching cart item
  const activeCartItems = orders.filter(o => !o.deleted && cartTimers[o.id]);
  if (activeCartItems.length === 0) { speak('No orders available for cancellation.'); return false; }

  // Find by item name or just cancel the latest
  let target = activeCartItems.find(o => lower.includes(o.item.toLowerCase()));
  if (!target) target = activeCartItems[0];

  cancelFromCart(target.id);
  return true;
}

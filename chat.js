(function () {
  'use strict';

  var INIT_KEY = '__TEKTON_ASSIST_AI_V6__';
  if (window[INIT_KEY]) return;
  window[INIT_KEY] = true;

  function initTektonChat() {
    var config = window.TEKTON_CHAT || {};
    var proxyUrl = String(config.proxyUrl || '').trim();
    var specsPageUrl = String(config.specsPageUrl || '#specifications').trim();
    var maxChars = Number(config.maxChars || 800);
    var voiceEnabled = config.voiceEnabled !== false;

    var fabBtn = document.getElementById('aiFabBtn');
    var modal = document.getElementById('aiLiftModal');
    var closeBtn = document.getElementById('aiChatClose');
    var voiceToggle = document.getElementById('aiVoiceToggle');
    var log = document.getElementById('aiChatLog');
    var form = document.getElementById('aiChatForm');
    var input = document.getElementById('aiChatInput');
    var micBtn = document.getElementById('aiMicBtn');
    var sendBtn = document.getElementById('aiChatSend');

    if (!fabBtn || !modal || !closeBtn || !log || !form || !input) return;

    var lang = 'en';
    var processing = false;
    var welcomeShown = false;
    var voiceOutEnabled = voiceEnabled;
    var history = [];
    var cachedVoices = [];
    var lastSavedSignature = '';

    var lead = {
      requirement: '',
      capacity: '',
      floors: '',
      location: '',
      name: '',
      mobile: ''
    };

    var SYSTEM_PROMPT = [
      'You are Tekton Assist, a calm, experienced elevator consultant for Tekton Elevators (Chennai, Kovilpatti, Tenkasi, Tiruchirappalli, Bengaluru).',
      'Answer any general or technical question naturally without menus. Keep replies to 2-4 sentences and match English, Tamil, or Tanglish.',
      'Standards & safety: treat IS 17900 as the current BIS lift safety standard (mention IS 14665 only as legacy context on older lifts), alongside IS 17515 (energy) and NBC/state Lift Act norms.',
      'Explain cost drivers (stops, shaft size, door type, SS 304 / navy #081B36 / champagne-gold #C79A54 finishes) rather than fixed prices, and include 1-2 short IS safety follow-ups in followUps (UCMP, door interlocks, shaft waterproofing/earthing, stretcher/fire-recall, or AMC logs).',
      'Passively collect requirement, capacity, floors, location, name, and 10-digit mobile inside the conversation.',
      'Return ONLY valid JSON: {"reply":"...","followUps":["..."],"lead":{"requirement":"","capacity":"","floors":"","location":"","name":"","mobile":""}}'
    ].join(' ');

    function extractPhone(text) {
      var digits = String(text || '').replace(/\D/g, '');
      if (digits.indexOf('91') === 0 && digits.length === 12) digits = digits.slice(2);
      return /^[6-9]\d{9}$/.test(digits) ? '+91' + digits : '';
    }

    function mergeLead(patch) {
      if (!patch || typeof patch !== 'object') return;
      ['requirement', 'capacity', 'floors', 'location', 'name'].forEach(function (k) {
        var val = String(patch[k] || '').trim();
        if (val) lead[k] = val;
      });
      var phone = extractPhone(patch.mobile || '');
      if (phone) lead.mobile = phone;
    }

    function escapeHtml(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }

    function refreshVoices() {
      if ('speechSynthesis' in window) {
        cachedVoices = window.speechSynthesis.getVoices() || [];
      }
    }

    function stopSpeech() {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    }

    function speakReply(text) {
      if (!voiceOutEnabled || !('speechSynthesis' in window) || !text) return;
      refreshVoices();
      var clean = String(text)
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
        .replace(/\s*\/\s*/g, lang === 'ta' ? ' அல்லது ' : ' or ')
        .replace(/\bAMC\b/gi, lang === 'ta' ? 'ஏ எம் சி' : 'A M C')
        .replace(/\bG\+(\d+)/gi, lang === 'ta' ? 'கிரவுண்ட் பிளஸ் $1' : 'ground plus $1')
        .trim();
      if (!clean) return;
      stopSpeech();
      var u = new SpeechSynthesisUtterance(clean);
      var target = lang === 'ta' ? 'ta-IN' : 'en-IN';
      var match = cachedVoices.find(function (v) {
        return String(v.lang || '').toLowerCase().indexOf(target.slice(0, 2)) === 0;
      });
      if (match) u.voice = match;
      u.lang = match ? match.lang : target;
      u.rate = 0.96;
      window.speechSynthesis.speak(u);
    }

    function appendMessage(role, text, shouldSpeak) {
      var msg = document.createElement('div');
      msg.className = 'tkmsg ' + (role === 'user' ? 'tkmsg--user' : 'tkmsg--bot');
      var body = document.createElement('div');
      body.className = 'tkmsg__body';
      body.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');
      msg.appendChild(body);
      log.appendChild(msg);
      log.scrollTop = log.scrollHeight;
      if (role !== 'user' && shouldSpeak !== false) speakReply(text);
    }

    function defaultFollowUps(text) {
      var isTa = lang === 'ta' || /[\u0B80-\u0BFF]/.test(text);
      if (/safety|is\s*17900|is\s*14665|rain|monsoon|shock|lock|ucmp/i.test(text)) {
        return isTa
          ? ['UCMP மற்றும் டோர் லாக் எப்படி இருக்கும்?', 'மழைக்கால ஷாஃப்ட் எர்திங் என்ன?']
          : ['Does it include UCMP & door locks?', 'How is shaft earthing & rain protection handled?'];
      }
      return isTa
        ? ['எத்தனை மாடி, ஷாஃப்ட் சைஸ் என்ன?', 'IS 17900 பாதுகாப்பு விவரம் சொல்லுங்க']
        : ['How many stops & what shaft size?', 'Walk me through IS 17900 safety checks'];
    }

    function appendFollowUps(items) {
      if (!Array.isArray(items) || !items.length) return;
      var box = document.createElement('div');
      box.className = 'tkmsg tkmsg--bot tekton-followups';
      items.slice(0, 2).forEach(function (q) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tekton-menu-btn';
        btn.textContent = q;
        btn.addEventListener('click', function () {
          box.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
          handleUserInput(q);
        });
        box.appendChild(btn);
      });
      log.appendChild(box);
      log.scrollTop = log.scrollHeight;
    }

    async function maybeSaveLead() {
      if (!proxyUrl || !lead.name || !lead.mobile) return;
      var sig = [lead.name, lead.mobile, lead.location, lead.floors, lead.requirement, lead.capacity].join('|');
      if (sig === lastSavedSignature) return;
      try {
        var res = await fetch(proxyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'lead',
            sheetSource: 'Drawing_Leads',
            language: lang,
            clientName: lead.name,
            clientPhone: lead.mobile,
            siteLocation: lead.location,
            floors: lead.floors,
            requirement: lead.requirement,
            capacity: lead.capacity
          })
        });
        if (res.ok) lastSavedSignature = sig;
      } catch (e) {
        console.error('Lead save failed:', e);
      }
    }

    async function askAI(userText) {
      if (/[\u0B80-\u0BFF]/.test(userText)) lang = 'ta';
      history.push({ role: 'user', content: userText });
      history = history.slice(-12);

      var directPhone = extractPhone(userText);
      if (directPhone && !lead.mobile) lead.mobile = directPhone;

      if (!proxyUrl) {
        appendMessage('bot', 'Set window.TEKTON_CHAT.proxyUrl to your Apps Script Gemini proxy to enable live AI replies.');
        return;
      }

      var res = await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'chat',
          systemPrompt: SYSTEM_PROMPT,
          language: lang,
          lead: lead,
          messages: history
        })
      });

      if (!res.ok) {
        appendMessage('bot', 'Temporary connection issue (' + res.status + '). Please try again in a moment.');
        return;
      }

      var raw = await res.text();
      var replyText = raw;
      var followUps = defaultFollowUps(userText);

      try {
        var parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
        if (parsed.reply) replyText = String(parsed.reply);
        if (Array.isArray(parsed.followUps) && parsed.followUps.length) followUps = parsed.followUps;
        if (parsed.lead) mergeLead(parsed.lead);
      } catch (_) {}

      history.push({ role: 'assistant', content: replyText });
      appendMessage('bot', replyText);
      appendFollowUps(followUps);
      await maybeSaveLead();

      if (/spec|specification|catalog/i.test(userText) && specsPageUrl.charAt(0) === '#') {
        var el = document.querySelector(specsPageUrl);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (micBtn && SpeechRecognition) {
      var rec = new SpeechRecognition();
      rec.interimResults = false;
      rec.continuous = false;
      rec.onstart = function () { micBtn.classList.add('is-listening'); };
      rec.onend = function () { micBtn.classList.remove('is-listening'); };
      rec.onerror = function () { micBtn.classList.remove('is-listening'); };
      rec.onresult = function (ev) {
        var txt = ev.results && ev.results[0] && ev.results[0][0] ? String(ev.results[0][0].transcript || '').trim() : '';
        if (txt) handleUserInput(txt);
      };
      micBtn.addEventListener('click', function () {
        if (processing) return;
        stopSpeech();
        rec.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
        try { rec.start(); } catch (_) { rec.stop(); }
      });
    } else if (micBtn) {
      micBtn.style.display = 'none';
    }

    if (voiceToggle && 'speechSynthesis' in window) {
      refreshVoices();
      window.speechSynthesis.onvoiceschanged = refreshVoices;
      voiceToggle.textContent = voiceOutEnabled ? '🔊' : '🔇';
      voiceToggle.addEventListener('click', function () {
        voiceOutEnabled = !voiceOutEnabled;
        voiceToggle.textContent = voiceOutEnabled ? '🔊' : '🔇';
        if (!voiceOutEnabled) stopSpeech();
      });
    }

    async function handleUserInput(text) {
      var clean = String(text || '').trim();
      if (!clean || clean.length > maxChars || processing) return;
      stopSpeech();
      appendMessage('user', clean, false);
      processing = true;
      input.disabled = true;
      if (sendBtn) sendBtn.disabled = true;
      try {
        await askAI(clean);
      } finally {
        processing = false;
        input.disabled = false;
        if (sendBtn) sendBtn.disabled = false;
        input.focus();
      }
    }

    function openChat() {
      modal.style.removeProperty('display');
      modal.classList.add('is-active', 'doors-open');
      modal.setAttribute('aria-hidden', 'false');
      if (!welcomeShown) {
        welcomeShown = true;
        appendMessage('bot', 'Hi! Ask me anything about lifts, IS 17900 safety, or general topics in English or Tamil.');
      }
    }

    function closeChat() {
      stopSpeech();
      modal.classList.remove('doors-open', 'is-active');
      modal.setAttribute('aria-hidden', 'true');
    }

    fabBtn.addEventListener('click', function (e) { e.preventDefault(); openChat(); });
    closeBtn.addEventListener('click', function (e) { e.preventDefault(); closeChat(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = input.value.trim();
      input.value = '';
      if (val) handleUserInput(val);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTektonChat);
  } else {
    initTektonChat();
  }
})();

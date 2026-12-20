(function () {
  'use strict';

  var INIT_KEY = '__TEKTON_ASSIST_AI_V7__';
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

    var lang = 'en'; // 'en' | 'ta' | 'kn'
    var processing = false;
    var welcomeShown = false;
    var voiceOutEnabled = voiceEnabled;
    var history = [];
    var cachedVoices = [];
    var lastSavedSignature = '';
    var recognition = null;
    var isListening = false;

    var lead = {
      requirement: '',
      capacity: '',
      floors: '',
      location: '',
      name: '',
      mobile: ''
    };

    var SYSTEM_PROMPT = [
      'You are Tekton Assist, a calm, friendly, human-like elevator consultant for Tekton Elevators (Chennai, Kovilpatti, Tenkasi, Tiruchirappalli, Bengaluru).',
      'Always reply in the exact language and script the user uses (English, Tamil, Tanglish, Kannada, or Kanglish). Keep replies natural and concise (2-3 sentences), never robotic.',
      'For casual chat, acknowledge naturally first. At most once every 2-3 turns, use a smooth pivot to building comfort, stairs, power, or safety; if the user declines lifts or shifts topics, drop the pivot immediately.',
      'Standards & safety: treat IS 17900 as the current BIS lift safety standard (mention IS 14665 only as legacy context on older lifts), alongside IS 17515 and NBC/state Lift Act norms.',
      'Explain cost drivers (stops, shaft size, door type, SS 304 / navy #081B36 / champagne-gold #C79A54 finishes) rather than fixed prices, and include up to 2 short IS safety follow-ups in followUps.',
      'Passively collect requirement, capacity, floors, location, name, and 10-digit mobile only when explicitly stated.',
      'Return ONLY valid JSON: {"reply":"...","followUps":["..."],"lead":{"requirement":"","capacity":"","floors":"","location":"","name":"","mobile":""}}'
    ].join(' ');

    function detectLanguage(text) {
      if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
      if (/[\u0C80-\u0CFF]/.test(text)) return 'kn';
      return lang;
    }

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
      if ('speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch (_) {}
      }
    }

    function bargeIn(stopMic) {
      stopSpeech();
      if (stopMic && recognition && isListening) {
        try { recognition.abort(); } catch (_) {}
        isListening = false;
        if (micBtn) micBtn.classList.remove('is-listening');
      }
    }

    function pickVoice(targetLang) {
      var prefix = targetLang.slice(0, 2).toLowerCase();
      return (
        cachedVoices.find(function (v) {
          return String(v.lang || '').toLowerCase() === targetLang.toLowerCase() && /google|natural|neural|india/i.test(v.name || '');
        }) ||
        cachedVoices.find(function (v) {
          return String(v.lang || '').toLowerCase() === targetLang.toLowerCase();
        }) ||
        cachedVoices.find(function (v) {
          return String(v.lang || '').toLowerCase().indexOf(prefix) === 0;
        }) ||
        null
      );
    }

    function speakReply(text) {
      if (!voiceOutEnabled || !('speechSynthesis' in window) || !text) return;
      refreshVoices();
      var clean = String(text)
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
        .replace(/\s*\/\s*/g, lang === 'ta' ? ' அல்லது ' : (lang === 'kn' ? ' ಅಥವಾ ' : ' or '))
        .replace(/\bAMC\b/gi, lang === 'ta' ? 'ஏ எம் சி' : 'A M C')
        .replace(/\bG\+(\d+)/gi, lang === 'ta' ? 'கிரவுண்ட் பிளஸ் $1' : 'ground plus $1')
        .trim();
      if (!clean) return;
      stopSpeech();
      var u = new SpeechSynthesisUtterance(clean);
      var target = lang === 'ta' ? 'ta-IN' : (lang === 'kn' ? 'kn-IN' : 'en-IN');
      var match = pickVoice(target);
      if (match) u.voice = match;
      u.lang = match ? match.lang : target;
      u.rate = 1.0;
      u.pitch = 1.02;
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
      var isKn = lang === 'kn' || /[\u0C80-\u0CFF]/.test(text);
      if (isKn) {
        return ['ಎಷ್ಟು ಮಹಡಿ ಮತ್ತು ಶಾಫ್ಟ್ ಅಳತೆ?', 'IS 17900 ಸುರಕ್ಷತಾ ವಿವರ ತಿಳಿಸಿ'];
      }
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
          bargeIn(true);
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
      lang = detectLanguage(userText);
      var outgoingMessages = history.slice(-11).concat([{ role: 'user', content: userText }]);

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
          message: userText,
          systemPrompt: SYSTEM_PROMPT,
          language: lang,
          lead: lead,
          messages: outgoingMessages
        })
      });

      if (!res.ok) {
        appendMessage('bot', 'Temporary connection issue (' + res.status + '). Please try again in a moment.');
        return;
      }

      var raw = await res.text();
      var replyText = '';
      var followUps = defaultFollowUps(userText);

      try {
        var parsed = JSON.parse(raw.replace(/```json|```/g, '').trim());
        if (parsed && parsed.ok === false && !parsed.reply) {
          appendMessage('bot', 'No chat message was received by Apps Script. Please retry.', false);
          return;
        }
        replyText = String((parsed && parsed.reply) || raw || '').trim();
        if (parsed && Array.isArray(parsed.followUps) && parsed.followUps.length) followUps = parsed.followUps;
        if (parsed && parsed.lead) mergeLead(parsed.lead);
      } catch (_) {
        replyText = String(raw || '').trim();
      }

      if (!replyText) {
        appendMessage('bot', 'No chat message was received by Apps Script. Please retry.', false);
        return;
      }

      history = outgoingMessages.concat([{ role: 'assistant', content: replyText }]).slice(-12);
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
      recognition = new SpeechRecognition();
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.onstart = function () {
        isListening = true;
        stopSpeech(); // Barge-in when mic starts
        micBtn.classList.add('is-listening');
      };
      recognition.onend = function () {
        isListening = false;
        micBtn.classList.remove('is-listening');
      };
      recognition.onerror = function () {
        isListening = false;
        micBtn.classList.remove('is-listening');
      };
      recognition.onresult = function (ev) {
        var txt = ev.results && ev.results[0] && ev.results[0][0] ? String(ev.results[0][0].transcript || '').trim() : '';
        if (txt) handleUserInput(txt);
      };
      micBtn.addEventListener('click', function () {
        if (processing) return;
        if (isListening) {
          bargeIn(true);
          return;
        }
        bargeIn(false);
        recognition.lang = lang === 'ta' ? 'ta-IN' : (lang === 'kn' ? 'kn-IN' : 'en-IN');
        try { recognition.start(); } catch (_) { bargeIn(true); }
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
      bargeIn(true);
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
        appendMessage('bot', 'Hey! Ask me anything about lifts, IS 17900 safety, or general topics in English, Tamil, or Kannada.');
      }
    }

    function closeChat() {
      bargeIn(true);
      modal.classList.remove('doors-open', 'is-active');
      modal.setAttribute('aria-hidden', 'true');
    }

    input.addEventListener('input', function () {
      if (input.value.trim()) stopSpeech(); // Barge-in on typing
    });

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

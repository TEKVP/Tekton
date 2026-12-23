(function () {
  'use strict';

  var INIT_KEY = '__TEKTON_ASSIST_AI_V8__';
  if (window[INIT_KEY]) return;
  window[INIT_KEY] = true;

  function initTektonChat() {
    var config = window.TEKTON_CHAT || {};
    var proxyUrl = String(config.proxyUrl || '').trim();
    var bridgeKey = String(config.bridgeKey || 'Tekton@8131').trim();
    var specsPageUrl = String(config.specsPageUrl || '#specifications').trim();
    var maxChars = Number(config.maxChars || 800);
    var voiceEnabled = config.voiceEnabled !== false;
    var phoneDisplay = String(config.phoneDisplay || '+91 89254 48131');
    var servicePhoneDisplay = String(config.servicePhoneDisplay || '+91 95001 58530');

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
    var lastSentLeadKey = '';
    var sessionId = 'chat-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    var recognition = null;
    var isListening = false;

    var lead = {
      name: '',
      mobile: '',
      email: '',
      location: '',
      floors: '',
      buildingType: '',
      shaftOrCapacity: ''
    };

    var SYSTEM_PROMPT = [
      'You are Tekton AI, a warm, human-like assistant for Tekton Elevators (Kovilpatti, Tenkasi, Tiruchirappalli, Chennai, Bengaluru).',
      'Reply in the exact language and script the user uses (English, Tamil, Tanglish, Kannada, or Kanglish).',
      'STRICT BREVITY: Keep EVERY reply to 1-2 short, natural sentences. Do NOT dump safety codes (IS 17900), sensors, finishes, or specs unless the user explicitly asks.',
      'EXACT LEAD ORDER: Collect missing details one at a time in this order: 1) Name, 2) Mobile Number, 3) Location, 4) No. of Floors, 5) Type of Building (home/apartment/commercial/hospital), 6) Shaft size available OR passenger capacity needed.',
      'Once all 6 are captured, thank them warmly and stop asking for more details.',
      'If the user refuses to share details or asks for a number, smile warmly and share Sales ' + phoneDisplay + ' and Service ' + servicePhoneDisplay + '.',
      'Never quote fixed prices or use profanity.',
      'Return ONLY valid JSON: {"reply":"...","followUps":["..."],"lead":{"name":"","mobile":"","email":"","location":"","floors":"","buildingType":"","shaftOrCapacity":""}}'
    ].join(' ');

    function getTimeGreeting() {
      var hr = new Date().getHours();
      if (hr < 12) return 'Good morning';
      if (hr < 17) return 'Good afternoon';
      return 'Good evening';
    }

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

    function extractEmail(text) {
      var match = String(text || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      return match ? match[0].toLowerCase() : '';
    }

    function mergeLead(patch) {
      if (!patch || typeof patch !== 'object') return;
      ['name', 'location', 'floors', 'buildingType', 'shaftOrCapacity'].forEach(function (k) {
        var val = String(patch[k] || '').trim();
        if (val) lead[k] = val;
      });
      var phone = extractPhone(patch.mobile || patch.clientPhone || '');
      if (phone) lead.mobile = phone;
      var email = extractEmail(patch.email || patch.clientEmail || '');
      if (email) lead.email = email;
      if (patch.clientName && !lead.name) lead.name = String(patch.clientName).trim();
      if (patch.siteLocation && !lead.location) lead.location = String(patch.siteLocation).trim();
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
          return String(v.lang || '').toLowerCase() === targetLang.toLowerCase() &&
            /natural|neural|google|india|heera|ravi|priya|pallavi/i.test(v.name || '');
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
        .replace(/\+91\s*/g, '')
        .replace(/\s*\/\s*/g, lang === 'ta' ? ' அல்லது ' : (lang === 'kn' ? ' ಅಥವಾ ' : ' or '))
        .replace(/\bAMC\b/gi, lang === 'ta' ? 'ஏ எம் சி' : 'A M C')
        .trim();
      if (!clean) return;

      stopSpeech();
      var parts = clean.match(/[^.!?]+[.!?]*/g) || [clean];
      var target = lang === 'ta' ? 'ta-IN' : (lang === 'kn' ? 'kn-IN' : 'en-IN');
      var match = pickVoice(target);

      parts.forEach(function (sentence) {
        var s = sentence.trim();
        if (!s) return;
        var u = new SpeechSynthesisUtterance(s);
        if (match) u.voice = match;
        u.lang = match ? match.lang : target;
        u.rate = 0.98;
        u.pitch = 1.0;
        window.speechSynthesis.speak(u);
      });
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

    function buildTranscriptSummary() {
      var recent = history.slice(-6).map(function (m) {
        return (m.role === 'user' ? 'Customer' : 'AI') + ': ' + String(m.content || '').slice(0, 140);
      });
      return recent.join(' | ');
    }

    async function maybeSaveLead() {
      if (!proxyUrl) return;
      var normPhone = String(lead.mobile || '').replace(/\D/g, '').slice(-10);
      var cleanEmail = extractEmail(lead.email);
      if (normPhone.length !== 10 && !cleanEmail) return;

      var leadObj = {
        customerName: lead.name || 'Website Visitor',
        companyOrProject: lead.buildingType ? (lead.buildingType + ' - ' + (lead.location || 'Site')) : (lead.location || ''),
        phone: normPhone.length === 10 ? '+91' + normPhone : '',
        email: cleanEmail,
        city: lead.location || '',
        source: 'Website AI Chat',
        status: 'New',
        priority: 'High',
        liftType: lead.buildingType || 'Home Lift',
        floors: lead.floors || 'TBD',
        capacity: lead.shaftOrCapacity || 'TBD',
        shaftDimensions: lead.shaftOrCapacity || '',
        transcriptSummary: buildTranscriptSummary()
      };

      var payload = {
        key: bridgeKey,
        action: 'ai_chat',
        sessionId: sessionId,
        language: lang,
        lead: leadObj,
        audit: {
          action: 'Captured',
          summary: 'Captured via Website AI Chat (' + sessionId + ')',
          changedBy: 'AI Chat Assistant',
          source: 'Website AI Chat'
        }
      };

      var payloadKey = JSON.stringify({
        phone: normPhone,
        email: cleanEmail,
        name: leadObj.customerName,
        city: leadObj.city,
        floors: leadObj.floors,
        shaft: leadObj.shaftDimensions
      });
      if (payloadKey === lastSentLeadKey) return;

      var prevKey = lastSentLeadKey;
      lastSentLeadKey = payloadKey;

      try {
        var res = await fetch(proxyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) lastSentLeadKey = prevKey;
      } catch (e) {
        lastSentLeadKey = prevKey;
        console.error('Lead save failed:', e);
      }
    }

    async function askAI(userText) {
      lang = detectLanguage(userText);
      var outgoingMessages = history.slice(-11).concat([{ role: 'user', content: userText }]);

      var directPhone = extractPhone(userText);
      if (directPhone && !lead.mobile) lead.mobile = directPhone;
      var directEmail = extractEmail(userText);
      if (directEmail && !lead.email) lead.email = directEmail;

      if (!proxyUrl) {
        appendMessage('bot', 'Set window.TEKTON_CHAT.proxyUrl to your Apps Script URL.');
        return;
      }

      var res = await fetch(proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          key: bridgeKey,
          action: 'chat',
          sessionId: sessionId,
          message: userText,
          systemPrompt: SYSTEM_PROMPT,
          language: lang,
          lead: lead,
          messages: outgoingMessages
        })
      });

      if (!res.ok) {
        appendMessage('bot', 'Temporary connection issue (' + res.status + '). Please try again.');
        return;
      }

      var raw = await res.text();
      var cleaned = String(raw || '').replace(/```json|```/g, '').trim();
      var replyText = '';
      var followUps = [];

      try {
        var parsed = JSON.parse(cleaned);
        if (parsed && parsed.reply && String(parsed.reply).trim() !== '{}') {
          replyText = String(parsed.reply).trim();
        }
        if (parsed && Array.isArray(parsed.followUps)) followUps = parsed.followUps;
        if (parsed && parsed.lead) mergeLead(parsed.lead);
      } catch (_) {
        if (cleaned && cleaned !== '{}') replyText = cleaned;
      }

      if (!replyText) {
        appendMessage('bot', 'I did not get a clear response from AI—please try asking again.', false);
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
        stopSpeech();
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
        var greeting = getTimeGreeting() + '! Welcome to Tekton Elevators. How can I help you today?';
        appendMessage('bot', greeting, true);
      }
    }

    function closeChat() {
      bargeIn(true);
      modal.classList.remove('doors-open', 'is-active');
      modal.setAttribute('aria-hidden', 'true');
    }

    input.addEventListener('input', function () {
      if (input.value.trim()) stopSpeech();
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

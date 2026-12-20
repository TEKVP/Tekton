(function () {
  'use strict';

  /* ============================================================
     TEKTON ASSIST — BILINGUAL (EN / TA) + WARM CONVERSATIONAL AI
     ============================================================ */

  var INIT_KEY = '__TEKTON_ASSIST_BILINGUAL_V3__';
  if (window[INIT_KEY]) return;
  window[INIT_KEY] = true;

  function initTektonChat() {
    var config = window.TEKTON_CHAT || {};

    var proxyUrl = String(config.proxyUrl || '').trim();
    var specsPageUrl = String(config.specsPageUrl || '#specifications').trim();
    var locationFile = String(config.locationFile || './data/india-locations.json');
    var knowledgeFile = String(config.knowledgeFile || './data/tekton-knowledge.json');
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

    if (!fabBtn || !modal || !closeBtn || !log || !form || !input) {
      console.error('Tekton Assist: required HTML elements are missing.');
      return;
    }

    var state = 'language'; // 'language' | 'main' | 'liftType' | 'afterSpecs' | 'contact' | 'lead...'
    var lang = 'en'; // 'en' or 'ta'
    var processing = false;
    var welcomeShown = false;
    var leadSaving = false;
    var voiceOutEnabled = voiceEnabled;

    var knowledge = null;
    var locations = [];
    var knowledgeLoaded = false;
    var locationsLoaded = false;

    function createEmptyLead() {
      return {
        requirement: '',
        capacity: '',
        floors: '',
        shaftSize: '',
        installationType: '',
        location: '',
        district: '',
        state: '',
        name: '',
        mobile: '',
        leadSaved: false
      };
    }

    var lead = createEmptyLead();

    /* ------------------------------------------------------------
       BILINGUAL CONVERSATION COPY (WARM, HUMAN TONE)
       ------------------------------------------------------------ */

        var COPY = {
      en: {
        langCode: 'en-IN',
        assistAsk: 'Hi there! How can I help you today? 😊',
        menuSpecs: 'Tell me about your lift types',
        menuContact: 'How to contact you?',
        menuEnquiry: 'Start a project enquiry',
        menuSafety: 'Safety and Standards',
        menuMaintenance: 'Maintenance and AMC',
        menuMain: 'Main Menu',
        chooseLiftAsk: 'Sure, I can help you pick the right lift! Which type would you like to check out?',
        specsRedirectMsg: 'Sure thing! Taking you straight to our Lift Specifications now. Let me quickly walk you through them. ✨',
        specsVoiceIntro: 'Here are the lifts we build at Tekton Elevators. ',
        afterSpecsAsk: 'Take a quick look! Want to know how to reach us, or share your project details?',
        contactWarm: 'Yeah, of course! 😊 Here are our contact details. And if you tell me a bit about you and your project, our team will get in touch really soon!',
        contactDetails:
          'Phone: ' + (config.phoneDisplay || '+91 89254 48131') + '\n' +
          'Service: ' + (config.servicePhoneDisplay || '+91 95001 58530') + '\n' +
          'Email: ' + (config.email || 'info@tektonelevators.com') + '\n' +
          'WhatsApp: +' + (config.whatsapp || '918925448131'),
        askName: 'By the way, what is your name? 😊',
        askMobile: 'Nice to meet you! Which mobile number should our team call you on?',
        askLocation: 'And which city or area is your project in?',
        askLiftForLead: 'Which kind of lift are you looking for?',
        askFloors: 'How many floors should the lift cover? For example, ground plus 2.',
        askCapacity: 'How many people do you expect to use it? Like 4, 6, or 8 passengers. If you are not sure, just say not sure.',
        saved: 'Awesome, thanks a lot {name}! 😊 I have saved your details, and our Tekton team will reach out to you soon.',
        invalidPhone: 'Hmm, that does not look like a 10 digit mobile number. Could you type it again?',
        invalidName: 'Could you please tell me your name?',
        liftSpecs: {
          'Home and Villa Lift': 'Our Home and Villa lifts are super quiet, smooth, and made to blend right into your home. We customize the cabin look and size to fit your space.',
          'Passenger Lift': 'Our Passenger lifts are built for apartments and offices, giving you a smooth, fast, and really safe ride every day.',
          'Hospital and Stretcher Lift': 'Our Hospital lifts have wide doors and spacious cabins so patients and stretchers can move comfortably and safely.',
          'Goods and Freight Lift': 'Our Goods lifts are tough and heavy duty, built to carry materials easily based on the weight you need.',
          'Modernisation': 'If you already have an old lift, we can upgrade it with modern controls, smoother doors, and the latest safety features.'
        }
      },
      ta: {
        langCode: 'ta-IN',
        assistAsk: 'வணக்கம்! உங்களுக்கு நான் எப்படி உதவலாம்? 😊',
        menuSpecs: 'உங்கள் லிஃப்ட் வகைகளை பற்றி சொல்லுங்க',
        menuContact: 'உங்களை எப்படி தொடர்பு கொள்வது?',
        menuEnquiry: 'புதிய ப்ராஜெக்ட் விவரம் பகிர',
        menuSafety: 'பாதுகாப்பு மற்றும் தரநிலைகள்',
        menuMaintenance: 'பராமரிப்பு மற்றும் AMC',
        menuMain: 'முதன்மை மெனு',
        chooseLiftAsk: 'சரி, கண்டிப்பா உதவுறேன்! எந்த வகை லிஃப்ட் பத்தி தெரிஞ்சுக்கணும்?',
        specsRedirectMsg: 'கண்டிப்பா! இப்போ லிஃப்ட் விவரங்கள் பகுதிக்கு போறோம். நான் சுலபமா விளக்குறேன். ✨',
        specsVoiceIntro: 'டெக்டன் எலிவேட்டர்ஸில் நாங்கள் செய்யும் லிஃப்ட் வகைகள் இதோ. ',
        afterSpecsAsk: 'பொறுமையா பாருங்க! எங்களை தொடர்பு கொள்ளணுமா, இல்லை உங்க ப்ராஜெக்ட் விவரங்களை பகிரலாமா?',
        contactWarm: 'ஆமாம், கண்டிப்பா! 😊 எங்க தொடர்பு விவரங்களை இதோ கொடுத்துருக்கேன். கூடவே உங்க பெயரும் நம்பரும் சொன்னீங்கன்னா, எங்க டீம் சீக்கிரமே உங்களுக்கு கால் பண்ணுவாங்க!',
        contactDetails:
          'போன்: ' + (config.phoneDisplay || '+91 89254 48131') + '\n' +
          'சர்வீஸ்: ' + (config.servicePhoneDisplay || '+91 95001 58530') + '\n' +
          'ஈமெயில்: ' + (config.email || 'info@tektonelevators.com') + '\n' +
          'வாட்ஸ்அப்: +' + (config.whatsapp || '918925448131'),
        askName: 'உங்க பெயர் என்னன்னு தெரிஞ்சுக்கலாமா? 😊',
        askMobile: 'ரொம்ப நன்றி! எங்க டீம் உங்களை கூப்பிட உங்க மொபைல் நம்பரை சொல்லுங்க.',
        askLocation: 'உங்க ப்ராஜெக்ட் எந்த ஊரு அல்லது ஏரியால இருக்கு?',
        askLiftForLead: 'உங்களுக்கு எந்த மாதிரி லிஃப்ட் தேவைப்படுது?',
        askFloors: 'எத்தனை மாடிக்கு லிஃப்ட் வேணும்? உதாரணத்துக்கு கிரவுண்ட் பிளஸ் 2.',
        askCapacity: 'எத்தனை பேர் போற மாதிரி வேணும்? நாலு, ஆறு, இல்லை எட்டு பேர். தெரியலைன்னா தெரியலைன்னு சொல்லுங்க.',
        saved: 'ரொம்ப நன்றி {name}! 😊 உங்க விவரங்களை நோட் பண்ணிட்டேன். எங்க டெக்டன் டீம் சீக்கிரமே உங்களை தொடர்பு கொள்வாங்க.',
        invalidPhone: 'தயவுசெஞ்சு சரியான பத்து இலக்க மொபைல் நம்பரை டைப் பண்ணுங்க.',
        invalidName: 'உங்க பெயரை மட்டும் கொஞ்சம் சொல்லுங்க.',
        liftSpecs: {
          'Home and Villa Lift': 'எங்க ஹோம் மற்றும் வில்லா லிஃப்ட் ரொம்ப அமைதியாவும் ஸ்மூத்தாவும் இருக்கும். உங்க வீட்டு இடத்துக்கு ஏத்த மாதிரி அழகா டிசைன் பண்ணி தருவோம்.',
          'Passenger Lift': 'அபார்ட்மென்ட் மற்றும் ஆபீஸுக்கு ஏத்த பாசஞ்சர் லிஃப்ட். வேகமாவும் பாதுகாப்பாவும் இருக்கும்.',
          'Hospital and Stretcher Lift': 'மருத்துவமனை லிஃப்ட் அகலமான கதவுகளோட இருக்கும். பேஷண்ட் மற்றும் ஸ்ட்ரெச்சரை ஈஸியா கொண்டு போகலாம்.',
          'Goods and Freight Lift': 'பொருட்களை ஏத்த இறக்க ரொம்ப ஸ்ட்ராங்கான கூட்ஸ் லிஃப்ட். உங்க எடைக்கு ஏத்த மாதிரி செஞ்சு தருவோம்.',
          'Modernisation': 'பழைய லிஃப்ட் இருந்தா, அதை புது கண்ட்ரோல் மற்றும் பாதுகாப்பு வசதிகளோட மாடர்னா அப்டேட் பண்ணி தருவோம்.'
        }
      }
    };

    function t(key) {
      return (COPY[lang] && COPY[lang][key]) || COPY.en[key] || '';
    }

    function activeVoiceLang() {
      return COPY[lang] ? COPY[lang].langCode : 'en-IN';
    }

    /* ------------------------------------------------------------
       WARM, HUMAN-LIKE VOICE ASSISTANT (EN + TA)
       ------------------------------------------------------------ */

    var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    var recognition = null;

    function pickBestFemaleVoice(targetLang) {
      if (!('speechSynthesis' in window)) return null;
      var voices = window.speechSynthesis.getVoices() || [];
      if (!voices.length) return null;

      var normTarget = String(targetLang || 'en-IN').toLowerCase();
      var prefix = normTarget.split('-')[0];

      function score(v) {
        var name = String(v.name || '').toLowerCase();
        var vLang = String(v.lang || '').toLowerCase();
        var s = 0;

        if (vLang === normTarget) s += 40;
        else if (vLang.indexOf(prefix + '-') === 0 || vLang === prefix) s += 25;

        if (/neural|natural|online|enhanced|premium|wavenet|journey|chirp/.test(name)) s += 35;
        if (/female|woman|pallavi|neerja|aria|jenny|samantha|veena|lekha|serena|karen/.test(name)) s += 25;
        if (/male|valluvar|david|mark|ravi|prabhat|guy|daniel/.test(name)) s -= 40;

        return s;
      }

      voices.sort(function (a, b) { return score(b) - score(a); });
      return voices[0] || null;
    }

        function formatForSpeech(text) {
      var isTamil = lang === 'ta';
      return String(text || '')
        .replace(/[\u{1F300}-\u{1FAFF}]/gu, '') // strip emojis
        .replace(/\s*\/\s*/g, isTamil ? ' அல்லது ' : ' or ') // never say "slash"
        .replace(/\s*—\s*/g, ', ')
        .replace(/\s*-\s*/g, ', ')
        .replace(/[()]/g, ', ')
        .replace(/•/g, ', ')
        .replace(/\bAMC\b/g, isTamil ? 'ஏ எம் சி' : 'A M C')
        .replace(/\bG\+(\d+)/gi, isTamil ? 'கிரவுண்ட் பிளஸ் $1' : 'ground plus $1')
        .replace(/\n+/g, '. ')
        .replace(/,\s*\./g, '.')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }

    function stopSpeech() {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }

    function speakReply(text) {
      if (!voiceOutEnabled || !('speechSynthesis' in window) || !text) return;
      var spoken = formatForSpeech(text);
      if (!spoken) return;

      stopSpeech();

      var utterance = new SpeechSynthesisUtterance(spoken);
      var targetLang = activeVoiceLang();
      var bestVoice = pickBestFemaleVoice(targetLang);

      if (bestVoice) {
        utterance.voice = bestVoice;
        utterance.lang = bestVoice.lang || targetLang;
      } else {
        utterance.lang = targetLang;
      }

      // Warm, natural conversational pacing
      utterance.rate = lang === 'ta' ? 0.94 : 0.96;
      utterance.pitch = 1.07;

      window.speechSynthesis.speak(utterance);
    }

    if (voiceToggle) {
      if (!('speechSynthesis' in window)) {
        voiceToggle.style.display = 'none';
      } else {
        voiceToggle.classList.toggle('is-muted', !voiceOutEnabled);
        voiceToggle.textContent = voiceOutEnabled ? '🔊' : '🔇';

        voiceToggle.addEventListener('click', function () {
          voiceOutEnabled = !voiceOutEnabled;
          voiceToggle.classList.toggle('is-muted', !voiceOutEnabled);
          voiceToggle.textContent = voiceOutEnabled ? '🔊' : '🔇';
          if (!voiceOutEnabled) stopSpeech();
        }, false);
      }
    }

    if (micBtn) {
      if (!SpeechRecognition) {
        micBtn.style.display = 'none';
      } else {
        recognition = new SpeechRecognition();
        recognition.interimResults = false;
        recognition.continuous = false;

        recognition.onstart = function () { micBtn.classList.add('is-listening'); };
        recognition.onend = function () { micBtn.classList.remove('is-listening'); };
        recognition.onerror = function () { micBtn.classList.remove('is-listening'); };

        recognition.onresult = function (event) {
          var transcript =
            event.results && event.results[0] && event.results[0][0]
              ? String(event.results[0][0].transcript || '').trim()
              : '';
          if (!transcript) return;
          input.value = transcript;
          processUserMessage(transcript);
          input.value = '';
        };

        micBtn.addEventListener('click', function () {
          if (processing) return;
          recognition.lang = activeVoiceLang();
          try {
            recognition.start();
          } catch (error) {
            recognition.stop();
          }
        }, false);
      }
    }

    /* ------------------------------------------------------------
       HELPERS & UI
       ------------------------------------------------------------ */

    function normalise(value) {
      return String(value == null ? '' : value)
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
    }

    function escapeHtml(value) {
      return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    function appendMessage(role, text, shouldSpeak) {
      var message = document.createElement('div');
      message.className = 'tkmsg ' + (role === 'user' ? 'tkmsg--user' : 'tkmsg--bot');

      var body = document.createElement('div');
      body.className = 'tkmsg__body';
      body.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');

      message.appendChild(body);
      log.appendChild(message);
      log.scrollTop = log.scrollHeight;

      if (role !== 'user' && shouldSpeak !== false) {
        speakReply(text);
      }
    }

    function showMenu(options) {
      var wrapper = document.createElement('div');
      wrapper.className = 'tkmsg tkmsg--bot tekton-menu-message';

      var body = document.createElement('div');
      body.className = 'tkmsg__body';

      options.forEach(function (option) {
        var button = document.createElement('button');
        button.type = 'button';
        button.className = 'tekton-menu-btn' + (option.back ? ' tekton-menu-btn--back' : '');
        button.textContent = option.label;

        button.addEventListener('click', function (event) {
          event.preventDefault();
          event.stopPropagation();
          if (processing) return;

          wrapper.querySelectorAll('button').forEach(function (btn) { btn.disabled = true; });
          if (typeof option.onClick === 'function') {
            option.onClick();
          } else {
            processUserMessage(option.value || option.label);
          }
        }, false);

        body.appendChild(button);
      });

      wrapper.appendChild(body);
      log.appendChild(wrapper);
      log.scrollTop = log.scrollHeight;
    }

    function setProcessing(value) {
      processing = !!value;
      input.disabled = processing;
      if (sendBtn) sendBtn.disabled = processing;
      if (micBtn) micBtn.disabled = processing;
    }

    /* ------------------------------------------------------------
       OPEN / CLOSE
       ------------------------------------------------------------ */

    var openDoorTimer = null;
    var focusTimer = null;
    var welcomeTimer = null;
    var closeHideTimer = null;

    function clearChatTimers() {
      if (openDoorTimer !== null) { window.clearTimeout(openDoorTimer); openDoorTimer = null; }
      if (focusTimer !== null) { window.clearTimeout(focusTimer); focusTimer = null; }
      if (welcomeTimer !== null) { window.clearTimeout(welcomeTimer); welcomeTimer = null; }
      if (closeHideTimer !== null) { window.clearTimeout(closeHideTimer); closeHideTimer = null; }
    }

    function openChat() {
      clearChatTimers();
      var alreadyOpen = modal.classList.contains('is-active');

      modal.style.removeProperty('display');
      modal.classList.add('is-active');
      modal.setAttribute('aria-hidden', 'false');

      if (!alreadyOpen) {
        modal.classList.remove('doors-open');
        void modal.offsetWidth;
        openDoorTimer = window.setTimeout(function () {
          modal.classList.add('doors-open');
        }, 120);
      } else {
        modal.classList.add('doors-open');
      }

      focusTimer = window.setTimeout(function () {
        if (input && !input.disabled && modal.classList.contains('is-active')) {
          input.focus();
        }
      }, 950);

      if (!welcomeShown) {
        welcomeShown = true;
        welcomeTimer = window.setTimeout(function () {
          if (!modal.classList.contains('is-active')) return;
          showLanguageSelection();
        }, 1000);
      }
    }

    function closeChat() {
      clearChatTimers();
      stopSpeech();
      modal.classList.remove('doors-open');
      closeHideTimer = window.setTimeout(function () {
        modal.classList.remove('is-active');
        modal.setAttribute('aria-hidden', 'true');
      }, 850);
    }

    /* ------------------------------------------------------------
       CONVERSATION STEPS
       ------------------------------------------------------------ */

    function showLanguageSelection() {
      state = 'language';
      appendMessage('bot', 'Warm wishes from Tekton Elevators! Please choose your language. / உங்கள் மொழியைத் தேர்ந்தெடுக்கவும்.', false);
      showMenu([
        {
          label: 'English',
          onClick: function () {
            lang = 'en';
            appendMessage('user', 'English', false);
            showMainMenu();
          }
        },
        {
          label: 'தமிழ் (Tamil)',
          onClick: function () {
            lang = 'ta';
            appendMessage('user', 'தமிழ்', false);
            showMainMenu();
          }
        }
      ]);
    }

    function showMainMenu() {
      state = 'main';
      appendMessage('bot', t('assistAsk'));
      showMenu([
        { label: t('menuSpecs'), value: 'specs' },
        { label: t('menuContact'), value: 'contact' },
        { label: t('menuEnquiry'), value: 'enquiry' },
        { label: 'English / தமிழ்', onClick: showLanguageSelection }
      ]);
    }

    function goToLiftSpecsAndSpeak(specificType) {
      appendMessage('bot', t('specsRedirectMsg'), false);

      // Jump/scroll directly to the Lift Specifications section or page
      if (specsPageUrl.charAt(0) === '#') {
        var section = document.querySelector(specsPageUrl);
        if (section) {
          section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else if (specsPageUrl) {
        // Opens on same page if desired, or navigate directly:
        try {
          window.open(specsPageUrl, '_self');
        } catch (e) {}
      }

      var specsObj = COPY[lang].liftSpecs;
      var voiceText = '';

      if (specificType && specsObj[specificType]) {
        voiceText = specsObj[specificType];
        appendMessage('bot', specificType + ': ' + voiceText);
      } else {
        var overview = Object.keys(specsObj).map(function (k) {
          return k + ' — ' + specsObj[k];
        }).join('\n\n');
        voiceText = t('specsVoiceIntro') + overview;
        appendMessage('bot', overview, false);
        speakReply(voiceText);
      }

      state = 'afterSpecs';
      appendMessage('bot', t('afterSpecsAsk'), false);
      showMenu([
        { label: t('menuContact'), value: 'contact' },
        { label: t('menuEnquiry'), value: 'enquiry' },
        { label: t('menuMain'), value: '0', back: true }
      ]);
    }

    function showContactAndCollect() {
      state = 'contact';
      appendMessage('bot', t('contactWarm'));
      appendMessage('bot', t('contactDetails'), false);

      // Immediately invite them to leave their details
      lead = createEmptyLead();
      state = 'leadName';
      appendMessage('bot', t('askName'), false);
    }

    function startLeadFlow() {
      lead = createEmptyLead();
      state = 'leadLiftType';
      appendMessage('bot', t('askLiftForLead'));
      showMenu([
        { label: 'Home / Villa Lift', value: 'Home / Villa Lift' },
        { label: 'Passenger Lift', value: 'Passenger Lift' },
        { label: 'Hospital / Stretcher Lift', value: 'Hospital / Stretcher Lift' },
        { label: 'Goods / Freight Lift', value: 'Goods / Freight Lift' },
        { label: 'Modernisation', value: 'Modernisation' }
      ]);
    }

    function extractPhone(text) {
      var digits = String(text || '').replace(/\D/g, '');
      if (digits.indexOf('91') === 0 && digits.length === 12) digits = digits.slice(2);
      return /^[6-9]\d{9}$/.test(digits) ? '+91' + digits : '';
    }

    async function submitLead() {
      if (lead.leadSaved || leadSaving) return;
      if (!proxyUrl) {
        appendMessage('bot', t('saved').replace('{name}', lead.name || 'Friend'));
        lead.leadSaved = true;
        return;
      }

      leadSaving = true;
      try {
        var response = await fetch(proxyUrl, {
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
        if (response.ok) {
          lead.leadSaved = true;
        }
      } catch (err) {
        console.error('Tekton lead submission error:', err);
      } finally {
        leadSaving = false;
      }

      state = 'saved';
      appendMessage('bot', t('saved').replace('{name}', lead.name || ''));
    }

    /* ------------------------------------------------------------
       ROUTER
       ------------------------------------------------------------ */

    async function routeMessage(text) {
      var value = normalise(text);

      if (value === '0' || value === 'main menu' || value === 'menu') {
        showMainMenu();
        return;
      }

      if (state === 'language') {
        if (value.indexOf('tam') !== -1 || value.indexOf('தமிழ்') !== -1) lang = 'ta';
        else lang = 'en';
        showMainMenu();
        return;
      }

      if (value.indexOf('contact') !== -1 || value.indexOf('phone') !== -1 || value.indexOf('தொடர்பு') !== -1) {
        showContactAndCollect();
        return;
      }

      if (
        value === 'specs' ||
        value.indexOf('lift type') !== -1 ||
        value.indexOf('spec') !== -1 ||
        value.indexOf('லிஃப்ட் வகை') !== -1
      ) {
        goToLiftSpecsAndSpeak('');
        return;
      }

      if (value === 'enquiry' || value.indexOf('enquir') !== -1 || value.indexOf('quote') !== -1) {
        startLeadFlow();
        return;
      }

      if (state === 'leadLiftType') {
        lead.requirement = String(text || '').trim();
        state = 'leadFloors';
        appendMessage('bot', t('askFloors'));
        return;
      }

      if (state === 'leadFloors') {
        lead.floors = String(text || '').trim();
        state = 'leadCapacity';
        appendMessage('bot', t('askCapacity'));
        return;
      }

      if (state === 'leadCapacity') {
        lead.capacity = String(text || '').trim();
        state = 'leadLocation';
        appendMessage('bot', t('askLocation'));
        return;
      }

      if (state === 'leadLocation') {
        lead.location = String(text || '').trim();
        state = 'leadName';
        appendMessage('bot', t('askName'));
        return;
      }

      if (state === 'leadName') {
        if (value.length < 2) {
          appendMessage('bot', t('invalidName'));
          return;
        }
        lead.name = String(text || '').trim();
        state = 'leadMobile';
        appendMessage('bot', t('askMobile'));
        return;
      }

      if (state === 'leadMobile') {
        var phone = extractPhone(text);
        if (!phone) {
          appendMessage('bot', t('invalidPhone'));
          return;
        }
        lead.mobile = phone;
        await submitLead();
        return;
      }

      showMainMenu();
    }

    async function processUserMessage(text) {
      if (processing) return;
      var clean = String(text || '').trim();
      if (!clean || clean.length > maxChars) return;

      appendMessage('user', clean, false);
      setProcessing(true);
      try {
        await routeMessage(clean);
      } catch (err) {
        console.error('Tekton Assist error:', err);
      } finally {
        setProcessing(false);
        input.focus();
      }
    }

    fabBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (!modal.classList.contains('is-active')) openChat();
    }, false);

    closeBtn.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      closeChat();
    }, false);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      e.stopPropagation();
      if (processing) return;
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      processUserMessage(text);
    }, false);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && modal.classList.contains('is-active')) closeChat();
    }, false);

    modal.classList.remove('is-active', 'doors-open');
    modal.setAttribute('aria-hidden', 'true');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTektonChat, false);
  } else {
    initTektonChat();
  }
})();

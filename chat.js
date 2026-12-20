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
        assistAsk: 'How may I assist you today? 😊',
        menuSpecs: 'Tell me about your lift types',
        menuContact: 'How to contact you?',
        menuEnquiry: 'Start a project enquiry',
        menuSafety: 'Safety & Standards',
        menuMaintenance: 'Maintenance / AMC',
        menuMain: 'Main Menu',
        chooseLiftAsk: 'We would love to help you pick the right lift! Which lift type would you like to see?',
        specsRedirectMsg: 'Sure thing! Taking you to our Lift Specifications section now, and let me walk you through the details. ✨',
        specsVoiceIntro: 'Here are the lift types we offer at Tekton Elevators. ',
        afterSpecsAsk: 'Take your time checking the details! Would you like to know how to contact us, or start a quick enquiry?',
        contactWarm: 'Yeah, sure! 😊 I will share our contact details right here — and if you tell me a little about you and your project, our team will contact you soon!',
        contactDetails:
          'Phone: ' + (config.phoneDisplay || '+91 89254 48131') + '\n' +
          'Service: ' + (config.servicePhoneDisplay || '+91 95001 58530') + '\n' +
          'Email: ' + (config.email || 'info@tektonelevators.com') + '\n' +
          'WhatsApp: +' + (config.whatsapp || '918925448131'),
        askName: 'May I know your name, please? 😊',
        askMobile: 'Thank you! What mobile number can our team reach you on?',
        askLocation: 'Which city or project location is this for?',
        askLiftForLead: 'Which type of lift are you looking for?',
        askFloors: 'How many floors or stops should the lift serve? (e.g., G+2 or 4 stops)',
        askCapacity: 'What capacity do you need? (e.g., 4, 6 or 8 passengers, or "not sure")',
        saved: 'Thank you so much, {name}! 😊 Your details are saved and our Tekton team will contact you soon.',
        invalidPhone: 'Could you please enter a valid 10-digit Indian mobile number?',
        invalidName: 'May I have your name so we know who to reach out to?',
        liftSpecs: {
          'Home / Villa Lift': 'Our Home and Villa Lifts are smooth, quiet, and designed beautifully for private residences. Capacity, cabin style, and shaft size are tailored to your home.',
          'Passenger Lift': 'Our Passenger Lifts are built for apartments and commercial buildings, balancing comfort, speed, and reliable safety.',
          'Hospital / Stretcher Lift': 'Our Hospital and Stretcher Lifts are planned for safe, gentle patient and stretcher movement with wide doors and spacious cabins.',
          'Goods / Freight Lift': 'Our Goods and Freight Lifts are engineered for heavy material movement, with load capacity and cabin area customized for your site.',
          'Modernisation': 'With Modernisation, we upgrade your existing lift with newer controls, doors, and safety features after a quick site inspection.'
        }
      },
      ta: {
        langCode: 'ta-IN',
        assistAsk: 'வணக்கம்! டெக்டன் எலிவேட்டர்ஸில் உங்களுக்கு நான் எப்படி உதவலாம்? 😊',
        menuSpecs: 'உங்கள் லிஃப்ட் வகைகளை பற்றி சொல்லுங்கள்',
        menuContact: 'உங்களை எப்படி தொடர்பு கொள்வது?',
        menuEnquiry: 'புதிய ப்ராஜெக்ட் விவரம் பகிர',
        menuSafety: 'பாதுகாப்பு & தரநிலைகள்',
        menuMaintenance: 'பராமரிப்பு / AMC',
        menuMain: 'முதன்மை மெனு',
        chooseLiftAsk: 'சரி! எந்த வகை லிஃப்ட் பற்றி தெரிந்துகொள்ள விரும்புகிறீர்கள்?',
        specsRedirectMsg: 'கண்டிப்பாக! இப்போது உங்களை லிஃப்ட் விவரங்கள் (Specifications) பகுதிக்கு அழைத்துச் செல்கிறேன். நான் குரல் மூலம் விவரிக்கிறேன். ✨',
        specsVoiceIntro: 'டெக்டன் எலிவேட்டர்ஸின் லிஃப்ட் வகைகள் இதோ. ',
        afterSpecsAsk: 'விவரங்களை பொறுமையாகப் பாருங்கள்! எங்களை எப்படி தொடர்பு கொள்வது என்று தெரிந்துகொள்ள வேண்டுமா?',
        contactWarm: 'ஆமாம், கண்டிப்பாக! 😊 எங்கள் தொடர்பு விவரங்களை இதோ தருகிறேன். அதோடு உங்கள் பெயர் மற்றும் விவரங்களைச் சொன்னால், எங்கள் குழு விரைவில் உங்களைத் தொடர்பு கொள்ளும்!',
        contactDetails:
          'தொலைபேசி: ' + (config.phoneDisplay || '+91 89254 48131') + '\n' +
          'சேவை: ' + (config.servicePhoneDisplay || '+91 95001 58530') + '\n' +
          'மின்னஞ்சல்: ' + (config.email || 'info@tektonelevators.com') + '\n' +
          'வாட்ஸ்அப்: +' + (config.whatsapp || '918925448131'),
        askName: 'உங்கள் பெயர் என்னவென்று தெரிந்துகொள்ளலாமா? 😊',
        askMobile: 'நன்றி! உங்களைத் தொடர்புகொள்ள உங்கள் மொபைல் எண்ணை சொல்லுங்கள்.',
        askLocation: 'இந்த ப்ராஜெக்ட் எந்த ஊர் அல்லது இடத்தில் உள்ளது?',
        askLiftForLead: 'உங்களுக்கு எந்த வகை லிஃப்ட் தேவைப்படுகிறது?',
        askFloors: 'லிஃப்ட் எத்தனை தளங்களுக்கு (floors/stops) செல்ல வேண்டும்? (எ.கா: G+2)',
        askCapacity: 'எத்தனை பேர் செல்லும் லிஃப்ட் தேவை? (எ.கா: 4, 6 பேர் அல்லது "தெரியவில்லை")',
        saved: 'மிக்க நன்றி, {name}! 😊 உங்கள் விவரங்கள் பதிவு செய்யப்பட்டுவிட்டன. எங்கள் குழு விரைவில் உங்களைத் தொடர்பு கொள்ளும்.',
        invalidPhone: 'தயவுசெய்து சரியான 10 இலக்க இந்திய மொபைல் எண்ணை உள்ளிடவும்.',
        invalidName: 'உங்கள் பெயரை உள்ளிடவும்.',
        liftSpecs: {
          'Home / Villa Lift': 'எங்கள் ஹோம் மற்றும் வில்லா லிஃப்ட்கள் வீடுகளுக்கு ஏற்றவாறு அமைதியாகவும், அழகாகவும் வடிவமைக்கப்பட்டுள்ளன.',
          'Passenger Lift': 'எங்கள் பாசஞ்சர் லிஃப்ட்கள் அடுக்குமாடி குடியிருப்புகள் மற்றும் வணிக கட்டிடங்களுக்கு பாதுகாப்பாகவும் வசதியாகவும் வடிவமைக்கப்பட்டுள்ளன.',
          'Hospital / Stretcher Lift': 'மருத்துவமனை லிஃப்ட்கள் நோயாளிகள் மற்றும் ஸ்ட்ரெச்சர்களை பாதுகாப்பாக கொண்டு செல்ல அகலமான கதவுகளுடன் வடிவமைக்கப்பட்டுள்ளன.',
          'Goods / Freight Lift': 'பொருட்கள் மற்றும் சரக்குகளை கொண்டு செல்ல எங்கள் கூட்ஸ் லிஃப்ட்கள் வலுவாக வடிவமைக்கப்பட்டுள்ளன.',
          'Modernisation': 'பழைய லிஃப்ட்களை நவீன கண்ட்ரோல் மற்றும் பாதுகாப்பு அம்சங்களுடன் நாங்கள் மேம்படுத்துகிறோம்.'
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
      return String(text || '')
        .replace(/[\u{1F300}-\u{1FAFF}]/gu, '') // strip emojis so voice doesn't read them
        .replace(/•/g, ', ')
        .replace(/\n+/g, '. ')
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

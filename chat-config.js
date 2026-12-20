/* ================================================================
   TEKTON ELEVATORS
   CHAT CONFIGURATION
   ================================================================ */

window.TEKTON_CHAT = {
  specsPageUrl: '#specifications',

  mode: 'hybrid',

  // Confirm this is your active Google Apps Script /exec URL
  proxyUrl:
    'https://script.google.com/macros/s/AKfycbzyC5W_4RxBC_NTLTnamk_UB-RVk3MHJ4aHMM_amtEiA6lxfVYalA-1GfNqrDt5fQw/exec',

  locationFile:
    './data/india-locations.json',

  knowledgeFile:
    './data/tekton-knowledge.json',

  browserAIEnabled: false,

  assistantName:
    'Tekton Assist',

  assistantRole:
    'Elevator advisor',

  maxChars:
    800,

  phone:
    '+918925448131',

  phoneDisplay:
    '+91 89254 48131',

  servicePhone:
    '+919500158530',

  servicePhoneDisplay:
    '+91 95001 58530',

  email:
    'info@tektonelevators.com',

  whatsapp:
    '918925448131',

  // Added for mascot & free Web Speech voice
  logo:
    './assets/logo-full.png',

  mascot:
    './assets/tekton-mascot.png',

  voiceEnabled: true,

  voiceLang: 'en-IN', // Default fallback; chat.js switches between en-IN and ta-IN
  voiceRate: 0.96,
  voicePitch: 1.07
};

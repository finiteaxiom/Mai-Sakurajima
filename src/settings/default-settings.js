const { DEFAULT_WALLPAPER_ID } = require('../pet/wallpaper-catalog');
const { PROVIDER_IDS } = require('../model/model-provider-registry');

function createDefaultSettings() {
  return {
    alwaysOnTop: true,
    openAtLogin: true,
    firstLaunch: true,
    position: null,
    invisibleMode: false,
    appearance: {
      wallpaper: DEFAULT_WALLPAPER_ID,
      theme: 'auto',
      glassIntensity: 'balanced',
      transparency: 72,
      uiScale: 100,
      chatDensity: 'comfortable',
      motion: 'full',
      avatars: {
        mai: '',
        user: ''
      }
    },
    reminder: {
      endAt: 0,
      label: '番茄钟',
      mode: 'study',
      startedAt: 0,
      minutes: 25
    },
    assistant: {
      morningEnabled: true,
      morningTime: '08:00',
      eveningEnabled: true,
      eveningTime: '21:30',
      activityTrackingEnabled: false,
      excludedApps: ['mai sakurajima', 'keepass', '1password', 'bitwarden'],
      knowledgeAutoRefresh: true
    },
    model: {
      provider: PROVIDER_IDS.EMBEDDED
    },
    agent: {
      enabled: false,
      runtime: 'mai-agent'
    },
    deepseek: {
      apiKeyEncrypted: '',
      apiKeyPlain: '',
      memoryEnabled: true,
      proactiveGreetingEnabled: true,
      proactiveFrequency: 'balanced',
      proactiveIntervalMinutes: 45,
      proactiveDailyLimit: 5,
      girlfriendModeEnabled: false,
      girlfriendIntensity: 'caring',
      girlfriendIntervalMinutes: 20,
      girlfriendMaxFollowUps: 4,
      momentsEnabled: true,
      weatherEnabled: false,
      weatherCity: '',
      lastGreetingAt: 0
    }
  };
}

module.exports = { createDefaultSettings };

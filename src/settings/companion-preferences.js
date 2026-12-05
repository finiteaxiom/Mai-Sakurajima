const { boundedInteger } = require('./bounded-integer');
const { PROACTIVE_POLICIES } = require('../life/intelligence');
const { MIN_CONTACT_INTERVAL_MINUTES, MAX_CONTACT_INTERVAL_MINUTES, MIN_CONTACT_COUNT, MAX_CONTACT_COUNT } = require('./chat-settings');
const { GIRLFRIEND_INTENSITIES } = require('./contact-policies');
const { MODEL: EMBEDDED_MODEL } = require('../model/embedded-model-provider');

function createCompanionPreferences({
  data, currentWallpaperState, currentAvatarState, modelGateway,
  publicReminderState
}) {
  function proactivePolicy() {
    const legacy = PROACTIVE_POLICIES[data.settings.deepseek.proactiveFrequency]
      || PROACTIVE_POLICIES.balanced;
    return {
      intervalMinutes: boundedInteger(
        data.settings.deepseek.proactiveIntervalMinutes,
        MIN_CONTACT_INTERVAL_MINUTES,
        MAX_CONTACT_INTERVAL_MINUTES,
        legacy.intervalMinutes
      ),
      dailyLimit: boundedInteger(
        data.settings.deepseek.proactiveDailyLimit,
        MIN_CONTACT_COUNT,
        MAX_CONTACT_COUNT,
        legacy.dailyLimit
      )
    };
  }

  function girlfriendPolicy() {
    const legacy = GIRLFRIEND_INTENSITIES[data.settings.deepseek.girlfriendIntensity]
      || GIRLFRIEND_INTENSITIES.caring;
    return {
      intervalMinutes: boundedInteger(
        data.settings.deepseek.girlfriendIntervalMinutes,
        MIN_CONTACT_INTERVAL_MINUTES,
        MAX_CONTACT_INTERVAL_MINUTES,
        legacy.firstDelayMinutes
      ),
      maxFollowUps: boundedInteger(
        data.settings.deepseek.girlfriendMaxFollowUps,
        MIN_CONTACT_COUNT,
        MAX_CONTACT_COUNT,
        legacy.maxFollowUps
      )
    };
  }

  function publicChatSettings() {
    const proactive = proactivePolicy();
    const girlfriend = girlfriendPolicy();
    const wallpaper = currentWallpaperState();
    const avatars = currentAvatarState();
    return {
      provider: data.settings.model.provider,
      providers: modelGateway.providers(),
      configured: modelGateway.configured(),
      model: EMBEDDED_MODEL,
      memoryEnabled: data.settings.deepseek.memoryEnabled !== false,
      proactiveGreetingEnabled: data.settings.deepseek.proactiveGreetingEnabled !== false,
      proactiveIntervalMinutes: proactive.intervalMinutes,
      proactiveDailyLimit: proactive.dailyLimit,
      girlfriendModeEnabled: data.settings.deepseek.girlfriendModeEnabled === true,
      girlfriendIntervalMinutes: girlfriend.intervalMinutes,
      girlfriendMaxFollowUps: girlfriend.maxFollowUps,
      momentsEnabled: data.settings.deepseek.momentsEnabled !== false,
      weatherEnabled: data.settings.deepseek.weatherEnabled === true,
      weatherCity: String(data.settings.deepseek.weatherCity || '').trim().slice(0, 80),
      appearance: {
        theme: data.settings.appearance.theme,
        glassIntensity: data.settings.appearance.glassIntensity,
        transparency: data.settings.appearance.transparency,
        uiScale: data.settings.appearance.uiScale,
        chatDensity: data.settings.appearance.chatDensity,
        motion: data.settings.appearance.motion
      },
      wallpaper: wallpaper.selected,
      wallpaperDefault: wallpaper.defaultId,
      wallpapers: wallpaper.wallpapers,
      avatarSelections: avatars.selections,
      avatarDefaults: avatars.defaults,
      avatarPaths: avatars.paths,
      avatars: avatars.avatars
    };
  }

  function publicPetSettings() {
    const { deepseek: _privateDeepSeek, model: _legacyModel, ...petSettings } = data.settings;
    return {
      ...petSettings,
      invisibleMode: data.settings.invisibleMode === true,
      reminder: publicReminderState(),
      deepseek: publicChatSettings()
    };
  }

  return {
    proactivePolicy, girlfriendPolicy, publicChatSettings, publicPetSettings
  };
}

module.exports = { createCompanionPreferences };

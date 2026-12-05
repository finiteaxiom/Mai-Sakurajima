'use strict';

const { PROVIDER_IDS } = require('../model/model-provider-registry');

const MIN_CONTACT_INTERVAL_MINUTES = 1;
const MAX_CONTACT_INTERVAL_MINUTES = 10080;
const MIN_CONTACT_COUNT = 1;
const MAX_CONTACT_COUNT = 999;

function requiredIntegerSetting(value, minimum, maximum, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${label}必须是 ${minimum}–${maximum} 之间的整数。`);
  }
  return number;
}

function prepareChatSettings(settings, input, normalizeAppearanceSettings) {
  const nextSettings = structuredClone(settings);
  nextSettings.model.provider = PROVIDER_IDS.EMBEDDED;
  if (input?.appearance && typeof input.appearance === 'object') {
    nextSettings.appearance = normalizeAppearanceSettings({ ...nextSettings.appearance, ...input.appearance });
  }
  if (typeof input?.memoryEnabled === 'boolean') {
    nextSettings.deepseek.memoryEnabled = input.memoryEnabled;
  }
  if (typeof input?.proactiveGreetingEnabled === 'boolean') {
    nextSettings.deepseek.proactiveGreetingEnabled = input.proactiveGreetingEnabled;
  }
  nextSettings.deepseek.proactiveIntervalMinutes = requiredIntegerSetting(
    input?.proactiveIntervalMinutes,
    MIN_CONTACT_INTERVAL_MINUTES,
    MAX_CONTACT_INTERVAL_MINUTES,
    '主动聊天间隔'
  );
  nextSettings.deepseek.proactiveDailyLimit = requiredIntegerSetting(
    input?.proactiveDailyLimit,
    MIN_CONTACT_COUNT,
    MAX_CONTACT_COUNT,
    '主动聊天每日次数'
  );
  if (typeof input?.girlfriendModeEnabled === 'boolean') {
    nextSettings.deepseek.girlfriendModeEnabled = input.girlfriendModeEnabled;
  }
  if (typeof input?.momentsEnabled === 'boolean') {
    nextSettings.deepseek.momentsEnabled = input.momentsEnabled;
  }
  nextSettings.deepseek.girlfriendIntervalMinutes = requiredIntegerSetting(
    input?.girlfriendIntervalMinutes,
    MIN_CONTACT_INTERVAL_MINUTES,
    MAX_CONTACT_INTERVAL_MINUTES,
    '女友消息间隔'
  );
  nextSettings.deepseek.girlfriendMaxFollowUps = requiredIntegerSetting(
    input?.girlfriendMaxFollowUps,
    MIN_CONTACT_COUNT,
    MAX_CONTACT_COUNT,
    '女友消息每轮次数'
  );
  const previousWeatherCity = String(nextSettings.deepseek.weatherCity || '').trim();
  const weatherCity = typeof input?.weatherCity === 'string'
    ? input.weatherCity.trim().slice(0, 80)
    : previousWeatherCity;
  if (typeof input?.weatherEnabled === 'boolean') {
    nextSettings.deepseek.weatherEnabled = input.weatherEnabled;
  }
  if (nextSettings.deepseek.weatherEnabled === true && !weatherCity) {
    throw new Error('开启天气后，请填写城市名称。');
  }
  nextSettings.deepseek.weatherCity = weatherCity;
  return { nextSettings, cityChanged: weatherCity.toLocaleLowerCase('zh-CN') !== previousWeatherCity.toLocaleLowerCase('zh-CN') };
}

module.exports = { MIN_CONTACT_INTERVAL_MINUTES, MAX_CONTACT_INTERVAL_MINUTES, MIN_CONTACT_COUNT, MAX_CONTACT_COUNT, prepareChatSettings };

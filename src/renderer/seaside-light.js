window.seasideLight = (weather = '', now = new Date()) => {
  const h = now.getHours() + now.getMinutes() / 60;
  if (/雨|雷|rain/.test(weather)) return 'rain';
  if (h < 5 || h >= 23.5) return 'sleep';
  if (h >= 19) return 'night';
  if (h >= 16.5 || h < 7) return 'dusk';
  return 'day';
};

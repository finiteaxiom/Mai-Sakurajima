const GIRLFRIEND_INTENSITIES = {
  gentle: {
    firstDelayMinutes: 45,
    followUpDelayMinutes: [60],
    maxFollowUps: 2
  },
  caring: {
    firstDelayMinutes: 20,
    followUpDelayMinutes: [18, 30, 45],
    maxFollowUps: 4
  },
  clingy: {
    firstDelayMinutes: 8,
    followUpDelayMinutes: [8, 12, 18, 25],
    maxFollowUps: 5
  }
};

module.exports = { GIRLFRIEND_INTENSITIES };

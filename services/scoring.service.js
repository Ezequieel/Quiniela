function getOutcome(homeGoals, awayGoals) {
  if (homeGoals > awayGoals) return '1';
  if (homeGoals < awayGoals) return '2';
  return 'X';
}

function calculatePoints(predictedHome, predictedAway, actualHome, actualAway) {
  const predictedOutcome = getOutcome(predictedHome, predictedAway);
  const actualOutcome = getOutcome(actualHome, actualAway);

  const exactScore = predictedHome === actualHome && predictedAway === actualAway;

  if (exactScore) {
    return 5;
  }

  if (predictedOutcome === actualOutcome) {
    return 2;
  }

  return 0;
}

module.exports = {
  getOutcome,
  calculatePoints,
};

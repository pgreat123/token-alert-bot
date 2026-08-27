import { Token, TokenScore, SignalLevel } from "../types/token";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function safeNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function scoreToken(token: Token): TokenScore {
  const volume = Math.max(0, safeNumber(token.volume24h));
  const liquidity = Math.max(0, safeNumber(token.liquidityUsd));
  const marketCap = Math.max(0, safeNumber(token.marketCapUsd));

  const change5m = safeNumber(token.priceChange5m);
  const change1h = safeNumber(token.priceChange1h);
  const change24h = safeNumber(token.priceChange24h);

  const buys = Math.max(0, safeNumber(token.buys24h));
  const sells = Math.max(0, safeNumber(token.sells24h));
  const totalTrades = buys + sells;

  const buyRatio =
    totalTrades > 0 ? buys / totalTrades : 0;

  const reasons: string[] = [];

  // ==========================================================
  // VOLUME — 20
  // ==========================================================

  let volumeScore = 0;

  if (volume >= 10_000_000) {
    volumeScore = 20;
    reasons.push("Exceptional trading activity");
  } else if (volume >= 5_000_000) {
    volumeScore = 18;
    reasons.push("Very strong trading activity");
  } else if (volume >= 1_000_000) {
    volumeScore = 16;
    reasons.push("Strong trading activity");
  } else if (volume >= 500_000) {
    volumeScore = 14;
    reasons.push("Healthy trading activity");
  } else if (volume >= 100_000) {
    volumeScore = 11;
    reasons.push("Good trading activity");
  } else if (volume >= 25_000) {
    volumeScore = 8;
  } else if (volume >= 10_000) {
    volumeScore = 5;
  } else if (volume >= 5_000) {
    volumeScore = 3;
  } else {
    reasons.push("Weak trading activity");
  }

  // ==========================================================
  // LIQUIDITY — 20
  // ==========================================================

  let liquidityScore = 0;

  if (liquidity >= 5_000_000) {
    liquidityScore = 20;
    reasons.push("Exceptional liquidity");
  } else if (liquidity >= 2_000_000) {
    liquidityScore = 19;
    reasons.push("Very strong liquidity");
  } else if (liquidity >= 1_000_000) {
    liquidityScore = 18;
    reasons.push("Strong liquidity");
  } else if (liquidity >= 500_000) {
    liquidityScore = 16;
    reasons.push("Healthy liquidity");
  } else if (liquidity >= 250_000) {
    liquidityScore = 14;
    reasons.push("Good liquidity");
  } else if (liquidity >= 100_000) {
    liquidityScore = 11;
  } else if (liquidity >= 50_000) {
    liquidityScore = 8;
  } else if (liquidity >= 25_000) {
    liquidityScore = 5;
  } else {
    liquidityScore = 1;
    reasons.push("Low liquidity");
  }

  // ==========================================================
  // MOMENTUM — 25
  // ==========================================================

  let momentumScore = 0;

  // 5 minute momentum
  if (change5m >= 2 && change5m <= 8) {
    momentumScore += 7;
    reasons.push("Fresh short-term acceleration");
  } else if (change5m > 8 && change5m <= 15) {
    momentumScore += 6;
    reasons.push("Strong short-term acceleration");
  } else if (change5m > 15 && change5m <= 25) {
    momentumScore += 4;
    reasons.push("Rapid short-term movement");
  } else if (change5m > 25 && change5m <= 40) {
    momentumScore += 2;
    reasons.push("Elevated short-term momentum");
  } else if (change5m > 40) {
    reasons.push("5m movement may be overheated");
  } else if (change5m >= 0) {
    momentumScore += 2;
  } else if (change5m >= -3) {
    momentumScore += 1;
  }

  // 1 hour momentum
  if (change1h >= 5 && change1h <= 15) {
    momentumScore += 10;
    reasons.push("Healthy 1h acceleration");
  } else if (change1h > 15 && change1h <= 30) {
    momentumScore += 9;
    reasons.push("Strong 1h momentum");
  } else if (change1h > 30 && change1h <= 50) {
    momentumScore += 6;
    reasons.push("Elevated 1h momentum");
  } else if (change1h > 50 && change1h <= 75) {
    momentumScore += 4;
    reasons.push("High 1h momentum");
  } else if (change1h > 75 && change1h <= 120) {
    momentumScore += 2;
    reasons.push("Extended 1h momentum");
  } else if (change1h > 120) {
    reasons.push("Extreme 1h pump risk");
  } else if (change1h >= 0) {
    momentumScore += 2;
  } else if (change1h >= -3) {
    momentumScore += 1;
  }

  // 24 hour momentum
  if (change24h >= 5 && change24h <= 40) {
    momentumScore += 8;
    reasons.push("Healthy 24h trend");
  } else if (change24h > 40 && change24h <= 80) {
    momentumScore += 6;
    reasons.push("Strong 24h trend");
  } else if (change24h > 80 && change24h <= 120) {
    momentumScore += 4;
    reasons.push("Elevated 24h momentum");
  } else if (change24h > 120 && change24h <= 200) {
    momentumScore += 2;
    reasons.push("Extended 24h momentum");
  } else if (change24h > 200) {
    reasons.push("Extreme 24h pump risk");
  } else if (change24h >= 0) {
    momentumScore += 2;
  } else if (change24h >= -5) {
    momentumScore += 1;
  }

  momentumScore = clamp(momentumScore, 0, 25);

  // ==========================================================
  // BUY PRESSURE — 20
  // ==========================================================

  let buyPressureScore = 0;

  if (totalTrades > 0) {
    if (buyRatio >= 0.72) {
      buyPressureScore = 20;
      reasons.push("Very strong buy pressure");
    } else if (buyRatio >= 0.65) {
      buyPressureScore = 18;
      reasons.push("Strong buy pressure");
    } else if (buyRatio >= 0.60) {
      buyPressureScore = 16;
      reasons.push("Healthy buy pressure");
    } else if (buyRatio >= 0.56) {
      buyPressureScore = 13;
      reasons.push("Positive buy pressure");
    } else if (buyRatio >= 0.52) {
      buyPressureScore = 9;
    } else if (buyRatio >= 0.48) {
      buyPressureScore = 4;
    } else {
      reasons.push("Selling pressure dominates");
    }
  } else {
    reasons.push("Insufficient trade data");
  }

  // Participation
  if (totalTrades >= 1500) {
    buyPressureScore += 5;
    reasons.push("Exceptional market participation");
  } else if (totalTrades >= 750) {
    buyPressureScore += 4;
    reasons.push("Strong market participation");
  } else if (totalTrades >= 300) {
    buyPressureScore += 3;
  } else if (totalTrades >= 100) {
    buyPressureScore += 1;
  }

  buyPressureScore = clamp(buyPressureScore, 0, 20);

  // ==========================================================
  // MARKET QUALITY
  // ==========================================================

  let marketQualityScore = 100;

  if (liquidity < 25_000) {
    marketQualityScore -= 45;
  } else if (liquidity < 50_000) {
    marketQualityScore -= 30;
  } else if (liquidity < 100_000) {
    marketQualityScore -= 18;
  } else if (liquidity < 250_000) {
    marketQualityScore -= 8;
  }

  if (volume > 0 && liquidity > 0) {
    const turnoverRatio = volume / liquidity;

    if (turnoverRatio > 100) {
      marketQualityScore -= 35;
      reasons.push("Extreme volume/liquidity imbalance");
    } else if (turnoverRatio > 50) {
      marketQualityScore -= 25;
      reasons.push("Very high volume/liquidity ratio");
    } else if (turnoverRatio > 25) {
      marketQualityScore -= 12;
    } else if (turnoverRatio >= 5) {
      marketQualityScore += 5;
    } else if (turnoverRatio >= 2) {
      marketQualityScore += 2;
    }
  }

  if (totalTrades < 10) {
    marketQualityScore -= 20;
  } else if (totalTrades < 50) {
    marketQualityScore -= 10;
  } else if (totalTrades >= 500) {
    marketQualityScore += 5;
  }

  marketQualityScore = clamp(marketQualityScore, 0, 100);

  // ==========================================================
  // EARLY ENTRY BONUS
  // ==========================================================

  let earlyBonus = 0;

  const healthyAcceleration =
    change5m >= 1 &&
    change5m <= 15 &&
    change1h >= 4 &&
    change1h <= 40;

  const healthyParticipation =
    totalTrades >= 25 &&
    buyRatio >= 0.55;

  const healthyLiquidity =
    liquidity >= 25_000;

  const notParabolic =
    change1h <= 75 &&
    change24h <= 180;

  if (
    healthyAcceleration &&
    healthyParticipation &&
    healthyLiquidity &&
    notParabolic
  ) {
    earlyBonus += 8;
    reasons.push("Early momentum setup with healthy participation");
  }

  // Market-cap / liquidity structure
  if (marketCap > 0 && liquidity > 0) {
    const ratio = marketCap / liquidity;

    if (ratio >= 3 && ratio <= 30) {
      earlyBonus += 3;
      reasons.push("Healthy market-cap/liquidity structure");
    } else if (ratio > 100) {
      earlyBonus -= 3;
      reasons.push("High market-cap/liquidity imbalance");
    }
  }

  // ==========================================================
  // RISK
  // ==========================================================

  let riskScore = 0;

  // Liquidity risk
  if (liquidity < 25_000) {
    riskScore += 45;
  } else if (liquidity < 50_000) {
    riskScore += 30;
  } else if (liquidity < 100_000) {
    riskScore += 18;
  } else if (liquidity < 250_000) {
    riskScore += 8;
  }

  // 24h extension risk
  if (change24h > 300) {
    riskScore += 40;
  } else if (change24h > 200) {
    riskScore += 30;
  } else if (change24h > 120) {
    riskScore += 22;
  } else if (change24h > 80) {
    riskScore += 14;
  } else if (change24h > 50) {
    riskScore += 8;
  }

  // 1h extension risk
  if (change1h > 150) {
    riskScore += 30;
  } else if (change1h > 100) {
    riskScore += 25;
  } else if (change1h > 60) {
    riskScore += 14;
  } else if (change1h > 40) {
    riskScore += 7;
  }

  // Low activity
  if (totalTrades < 10) {
    riskScore += 20;
  } else if (totalTrades < 50) {
    riskScore += 10;
  }

  // Heavy selling
  if (totalTrades > 0 && buyRatio < 0.45) {
    riskScore += 20;
  }

  // Extreme turnover
  if (
    volume > 0 &&
    liquidity > 0 &&
    volume / liquidity > 100
  ) {
    riskScore += 15;
  }

  riskScore = clamp(riskScore, 0, 100);

  // ==========================================================
  // FINAL SCORE
  // ==========================================================

  let score =
    volumeScore +
    liquidityScore +
    momentumScore +
    buyPressureScore +
    earlyBonus;

  // Quality bonus
  if (marketQualityScore >= 90) {
    score += 7;
  } else if (marketQualityScore >= 80) {
    score += 5;
  } else if (marketQualityScore >= 70) {
    score += 2;
  } else if (marketQualityScore < 50) {
    score -= 8;
  }

  // Risk is now a controlled penalty rather than a score killer.
  if (riskScore >= 80) {
    score -= 15;
  } else if (riskScore >= 70) {
    score -= 10;
  } else if (riskScore >= 55) {
    score -= 6;
  } else if (riskScore >= 40) {
    score -= 3;
  } else if (riskScore >= 25) {
    score -= 1;
  }

  // Extreme chase protection.
  // Only penalize extreme moves, rather than destroying normal momentum.
  if (change1h > 150 && change24h > 200) {
    score -= 7;
  }

  score = clamp(Math.round(score), 0, 100);

  // ==========================================================
  // CONFIDENCE
  // ==========================================================

  let confidence =
    45 +
    marketQualityScore * 0.25 +
    Math.min(totalTrades / 500, 1) * 15 -
    riskScore * 0.15;

  if (volume >= 500_000) {
    confidence += 4;
  }

  if (liquidity >= 250_000) {
    confidence += 5;
  }

  if (liquidity >= 1_000_000) {
    confidence += 3;
  }

  if (change1h > 0 && change24h > 0) {
    confidence += 3;
  }

  if (healthyAcceleration) {
    confidence += 4;
  }

  confidence = clamp(Math.round(confidence), 0, 99);

  // ==========================================================
  // SIGNAL LEVEL
  // ==========================================================

  let level: SignalLevel = "IGNORE";

  // GEM
  if (
    score >= 82 &&
    confidence >= 78 &&
    liquidity >= 75_000 &&
    riskScore < 45 &&
    marketQualityScore >= 75
  ) {
    level = "GEM";
  }

  // STRONG
  else if (
    score >= 62 &&
    confidence >= 65 &&
    liquidity >= 25_000 &&
    riskScore < 60 &&
    marketQualityScore >= 55
  ) {
    level = "STRONG";
  }

  // INTERESTING
  else if (
    score >= 48 &&
    confidence >= 55 &&
    marketQualityScore >= 45
  ) {
    level = "INTERESTING";
  }

  // WATCH
  else if (score >= 32) {
    level = "WATCH";
  }

  // ==========================================================
  // FINAL CONTEXT
  // ==========================================================

  if (
    liquidity >= 250_000 &&
    volume >= 500_000 &&
    buyRatio >= 0.55
  ) {
    reasons.push(
      "Strong liquidity and market participation"
    );
  }

  if (
    change1h > 0 &&
    change1h <= 20 &&
    change24h > 0 &&
    change24h <= 50
  ) {
    reasons.push(
      "Controlled momentum with room for continuation"
    );
  }

  if (riskScore >= 50) {
    reasons.push("Elevated risk setup");
  }

  if (
    level === "STRONG" ||
    level === "GEM"
  ) {
    reasons.push(
      "Multiple independent signals align"
    );
  }

  const uniqueReasons = [
    ...new Set(reasons)
  ];

  if (uniqueReasons.length === 0) {
    uniqueReasons.push(
      "No major positive catalysts detected"
    );
  }

  return {
    token,
    score,
    level,
    reasons: uniqueReasons,
    volumeScore,
    liquidityScore,
    momentumScore,
    buyPressureScore,
    confidence,
    riskScore,
    marketQualityScore
  };
}
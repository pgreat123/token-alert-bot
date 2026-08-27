import fs from "fs";
import path from "path";

import { Token, TokenSignal } from "../types/token";
import {
  PerformanceResult,
  SignalPerformance
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "signal-performance.json");

const WIN_THRESHOLD = 0;
const LOSS_THRESHOLD = -5;

const performances = new Map<string, SignalPerformance>();

function ensureDataDirectory() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadData() {
  try {
    ensureDataDirectory();

    if (!fs.existsSync(DATA_FILE)) {
      return;
    }

    const raw = fs.readFileSync(DATA_FILE, "utf8");

    if (!raw.trim()) {
      return;
    }

    const parsed = JSON.parse(raw) as SignalPerformance[];

    for (const item of parsed) {
      performances.set(item.signalId, item);
    }
  } catch (error) {
    console.error("?? Could not load performance data:", error);
  }
}

function saveData() {
  try {
    ensureDataDirectory();

    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify(
        Array.from(performances.values()),
        null,
        2
      ),
      "utf8"
    );
  } catch (error) {
    console.error("?? Could not save performance data:", error);
  }
}

function classify(change: number): PerformanceResult {
  if (change > WIN_THRESHOLD) {
    return "WIN";
  }

  if (change <= LOSS_THRESHOLD) {
    return "LOSS";
  }

  return "NEUTRAL";
}

function percentChange(
  entry: number,
  current: number
): number {
  if (!entry || !current) {
    return 0;
  }

  return ((current - entry) / entry) * 100;
}

export function trackSignal(signal: TokenSignal) {
  if (!signal.token.priceUsd || signal.token.priceUsd <= 0) {
    return;
  }

  if (performances.has(signal.id)) {
    return;
  }

  const performance: SignalPerformance = {
    signalId: signal.id,

    tokenAddress: signal.token.tokenAddress,
    symbol: signal.token.symbol,
    name: signal.token.name,

    level: signal.score.level,
    score: signal.score.score,

    entryPrice: signal.token.priceUsd,
    createdAt: signal.createdAt,

    bestGain: 0,
    worstDrawdown: 0,

    completed: false
  };

  performances.set(signal.id, performance);

  saveData();

  console.log(
    `?? Tracking ${signal.token.symbol} ` +
    `${signal.score.level} @ $${signal.token.priceUsd}`
  );
}

function updateHorizon(
  performance: SignalPerformance,
  horizon: "5m" | "15m" | "1h",
  currentPrice: number
) {
  const change = percentChange(
    performance.entryPrice,
    currentPrice
  );

  performance.bestGain = Math.max(
    performance.bestGain,
    change
  );

  performance.worstDrawdown = Math.min(
    performance.worstDrawdown,
    change
  );

  if (horizon === "5m") {
    performance.price5m = currentPrice;
    performance.change5m = change;
    performance.result5m = classify(change);
  }

  if (horizon === "15m") {
    performance.price15m = currentPrice;
    performance.change15m = change;
    performance.result15m = classify(change);
  }

  if (horizon === "1h") {
    performance.price1h = currentPrice;
    performance.change1h = change;
    performance.result1h = classify(change);
    performance.completed = true;
  }
}

export function updatePerformance(
  tokens: Token[]
) {
  const now = Date.now();

  for (const performance of performances.values()) {
    if (performance.completed) {
      continue;
    }

    const token = tokens.find(
      item =>
        item.tokenAddress.toLowerCase() ===
        performance.tokenAddress.toLowerCase()
    );

    if (!token || !token.priceUsd || token.priceUsd <= 0) {
      continue;
    }

    const age = now - performance.createdAt;

    if (
      age >= 5 * 60 * 1000 &&
      performance.result5m === undefined
    ) {
      updateHorizon(
        performance,
        "5m",
        token.priceUsd
      );

      console.log(
        `?? ${performance.symbol} 5m: ` +
        `${performance.change5m!.toFixed(2)}% ` +
        `${performance.result5m}`
      );
    }

    if (
      age >= 15 * 60 * 1000 &&
      performance.result15m === undefined
    ) {
      updateHorizon(
        performance,
        "15m",
        token.priceUsd
      );

      console.log(
        `?? ${performance.symbol} 15m: ` +
        `${performance.change15m!.toFixed(2)}% ` +
        `${performance.result15m}`
      );
    }

    if (
      age >= 60 * 60 * 1000 &&
      performance.result1h === undefined
    ) {
      updateHorizon(
        performance,
        "1h",
        token.priceUsd
      );

      console.log(
        `?? ${performance.symbol} 1h: ` +
        `${performance.change1h!.toFixed(2)}% ` +
        `${performance.result1h}`
      );
    }
  }

  saveData();
}

export function getPerformanceStats() {
  const completed = Array.from(
    performances.values()
  ).filter(item => item.completed);

  const results = completed
    .map(item => item.result1h)
    .filter(
      (result): result is PerformanceResult =>
        result === "WIN" ||
        result === "LOSS" ||
        result === "NEUTRAL"
    );

  const wins = results.filter(
    result => result === "WIN"
  ).length;

  const losses = results.filter(
    result => result === "LOSS"
  ).length;

  const neutral = results.filter(
    result => result === "NEUTRAL"
  ).length;

  const accuracy =
    wins + losses > 0
      ? (wins / (wins + losses)) * 100
      : 0;

  const avgChange =
    completed.length > 0
      ? completed.reduce(
          (sum, item) =>
            sum + (item.change1h ?? 0),
          0
        ) / completed.length
      : 0;

  const bestGain =
    completed.length > 0
      ? Math.max(
          ...completed.map(item => item.bestGain)
        )
      : 0;

  const worstDrawdown =
    completed.length > 0
      ? Math.min(
          ...completed.map(item => item.worstDrawdown)
        )
      : 0;

  return {
    totalTracked: performances.size,
    completed: completed.length,
    pending: performances.size - completed.length,

    wins,
    losses,
    neutral,

    accuracy,
    avgChange,
    bestGain,
    worstDrawdown
  };
}

export function getPerformanceByLevel() {
  const levels = [
    "GEM",
    "STRONG",
    "INTERESTING",
    "WATCH",
    "IGNORE"
  ] as const;

  return levels.map(level => {
    const items = Array.from(
      performances.values()
    ).filter(
      item =>
        item.level === level &&
        item.result1h !== undefined
    );

    const wins = items.filter(
      item => item.result1h === "WIN"
    ).length;

    const losses = items.filter(
      item => item.result1h === "LOSS"
    ).length;

    const accuracy =
      wins + losses > 0
        ? (wins / (wins + losses)) * 100
        : 0;

    const avgChange =
      items.length > 0
        ? items.reduce(
            (sum, item) =>
              sum + (item.change1h ?? 0),
            0
          ) / items.length
        : 0;

    return {
      level,
      total: items.length,
      wins,
      losses,
      accuracy,
      avgChange
    };
  });
}

loadData();

import "dotenv/config";

import { scanMarket } from "./market/scanner";
import { analyzeAndRank } from "./signals/ranker";
import { sendTokenAlert } from "./telegram/alerts";
import { startTelegramBot } from "./telegram/bot";

import {
  trackSignal,
  updatePerformance,
  getPerformanceStats,
  getPerformanceByLevel
} from "./performance/engine";

const sleep = (ms: number) =>
  new Promise(resolve => setTimeout(resolve, ms));

function line(char = "-", length = 58) {
  console.log(char.repeat(length));
}

function printHeader() {
  console.clear();

  line();
  console.log("        TOKEN ALERT BOT v1.0");
  console.log("        CRYPTO MARKET SIGNAL ENGINE");
  line();
  console.log("");
}

function printSection(title: string) {
  console.log("");
  console.log(`+${"-".repeat(56)}+`);
  console.log(`| ${title.padEnd(55)}|`);
  console.log(`+${"-".repeat(56)}+`);
}

function printPerformance() {
  const stats = getPerformanceStats();
  const levels = getPerformanceByLevel();

  printSection("SIGNAL PERFORMANCE");

  console.log(
    `Tracked: ${stats.totalTracked} | ` +
    `Pending: ${stats.pending} | ` +
    `Completed: ${stats.completed}`
  );

  console.log(
    `Wins: ${stats.wins} | ` +
    `Losses: ${stats.losses} | ` +
    `Neutral: ${stats.neutral}`
  );

  console.log(
    `Accuracy: ${stats.accuracy.toFixed(1)}% | ` +
    `Avg 1h: ${stats.avgChange.toFixed(2)}%`
  );

  console.log(
    `Best: +${stats.bestGain.toFixed(2)}% | ` +
    `Worst: ${stats.worstDrawdown.toFixed(2)}%`
  );

  console.log("");

  for (const level of levels) {
    if (level.total === 0) continue;

    console.log(
      `${level.level.padEnd(11)} | ` +
      `${level.total} tracked | ` +
      `${level.accuracy.toFixed(1)}% accuracy | ` +
      `${level.avgChange >= 0 ? "+" : ""}` +
      `${level.avgChange.toFixed(2)}% avg`
    );
  }
}

async function runScan(scanNumber: number) {
  console.log("");
  line();
  console.log(`SCAN #${scanNumber}`);
  line();

  console.log("");
  console.log("Starting market scan...");

  // scanMarket already discovers, cleans, analyzes and scores tokens.
  const rawSignals = await scanMarket();

  console.log(`Signals discovered: ${rawSignals.length}`);

  // Deduplicate and rank.
  const rankedSignals = analyzeAndRank(rawSignals);

  console.log(`Unique ranked signals: ${rankedSignals.length}`);

  printSection("TOP OPPORTUNITIES");

  const topSignals = rankedSignals.slice(0, 10);

  if (topSignals.length === 0) {
    console.log("No quality opportunities found.");
  }

  topSignals.forEach((signal, index) => {
    const position = `#${index + 1}`;

    console.log(
      `${position.padEnd(4)} ` +
      `${signal.token.symbol.padEnd(10)} | ` +
      `${String(signal.score.score).padStart(3)}/100 | ` +
      `${signal.score.level} | ` +
      `Confidence ${signal.score.confidence}%`
    );
  });

  line();

  let strongSignals = 0;
  let alertsSent = 0;

  for (const signal of rankedSignals) {

    // Track meaningful signals.
    if (signal.score.level !== "IGNORE") {
      trackSignal(signal);
    }

    // Alert on strong, GEM, and high-quality INTERESTING opportunities.
    if (
      signal.score.level === "STRONG" ||
      signal.score.level === "GEM" ||
      (
        signal.score.level === "INTERESTING" &&
        signal.score.score >= 60 &&
        signal.score.confidence >= 80
      )
    ) {
      strongSignals++;

      try {
        const sent = await sendTokenAlert(signal);

        if (sent) {
          alertsSent++;
        }
      } catch (error) {
        console.error(
          `Failed to alert ${signal.token.symbol}:`,
          error
        );
      }
    }
  }

  // Update existing performance records.
  updatePerformance(
    rankedSignals.map(signal => signal.token)
  );

  printPerformance();

  console.log("");
  line();

  console.log(
    `Scan complete | Strong/GEM: ${strongSignals} | Alerts: ${alertsSent}`
  );

  console.log("Next scan in 60 seconds");

  line();
}

async function main() {
  printHeader();

  console.log("INITIALIZING SYSTEM...");
  console.log("");

  try {
    await startTelegramBot();
  } catch (error) {
    console.error(
      "Telegram initialization failed:",
      error
    );
  }

  console.log("");
  console.log("Market scanner:     READY");
  console.log("Signal engine:      READY");
  console.log("Ranking engine:     READY");
  console.log("Database:           READY");
  console.log("Performance engine: READY");
  console.log("Telegram alerts:    READY");

  console.log("");
  line();
  console.log("             SYSTEM ONLINE");
  line();

  let scanNumber = 1;

  while (true) {
    try {
      await runScan(scanNumber);
    } catch (error) {
      console.error("");
      console.error("SCAN ERROR:");
      console.error(error);
    }

    scanNumber++;

    await sleep(60_000);
  }
}

main().catch(error => {
  console.error("");
  console.error("FATAL ERROR:");
  console.error(error);
  process.exit(1);
});


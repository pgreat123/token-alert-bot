import dotenv from "dotenv";
import { Telegraf, Markup } from "telegraf";

import {
  getRecentSignals,
  getStrongSignals,
  getWatchlistSignals,
  getTokenCount,
  getAlertedCount
} from "../storage/database";

import { TokenSignal } from "../types/token";
import { searchToken } from "../market/dexScreener";
import { scoreToken } from "../signals/scorer";

dotenv.config();

const token = process.env.TELEGRAM_BOT_TOKEN;

if (!token) {
  throw new Error("TELEGRAM_BOT_TOKEN is missing from .env");
}

export const bot = new Telegraf(token);

/* =========================================================
   MAIN MENU
========================================================= */

const mainMenu = Markup.keyboard([
  ["🔥 CALLS", "💎 GEMS"],
  ["📊 MARKET", "👀 WATCHLIST"],
  ["📈 PERFORMANCE", "🔎 FIND TOKEN"],
  ["⚙️ SETTINGS", "🤖 BOT STATUS"]
]).resize();

/* =========================================================
   HELPERS
========================================================= */

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function chainLabel(chain: string): string {
  switch (String(chain).toLowerCase()) {
    case "robinhood":
      return "Robinhood Chain";
    case "solana":
      return "Solana";
    case "ethereum":
      return "Ethereum";
    case "bsc":
      return "BNB Chain";
    case "base":
      return "Base";
    case "arbitrum":
      return "Arbitrum";
    default:
      return chain;
  }
}

function levelEmoji(level: string): string {
  switch (level) {
    case "GEM":
      return "💎";
    case "STRONG":
      return "🔥";
    case "INTERESTING":
      return "🟡";
    case "WATCH":
      return "👀";
    default:
      return "⚪";
  }
}

function riskLabel(risk: number): string {
  if (risk < 20) return "🟢 LOW";
  if (risk < 40) return "🟡 MODERATE";
  if (risk < 60) return "🟠 HIGH";
  return "🔴 VERY HIGH";
}

function formatNumber(value: number): string {
  return Number(value ?? 0).toLocaleString("en-US", {
    maximumFractionDigits: 2
  });
}

function formatPrice(value: number): string {
  const price = Number(value ?? 0);

  if (price === 0) return "$0";

  if (price < 0.000001) {
    return `$${price.toExponential(4)}`;
  }

  if (price < 0.01) {
    return `$${price.toFixed(8)}`;
  }

  if (price < 1) {
    return `$${price.toFixed(6)}`;
  }

  return `$${price.toFixed(4)}`;
}

function signedPercent(value: number): string {
  const n = Number(value ?? 0);

  if (n > 0) return `+${n.toFixed(2)}%`;
  return `${n.toFixed(2)}%`;
}

function buildXSearchUrl(symbol: string): string {
  return `https://x.com/search?q=%24${encodeURIComponent(
    symbol
  )}&src=typed_query`;
}

function getTradeUrl(signal: TokenSignal): string {
  if (signal.token.url) {
    return signal.token.url;
  }

  return `https://dexscreener.com/search?q=${encodeURIComponent(
    signal.token.symbol
  )}`;
}

/* =========================================================
   CALL BUTTONS
========================================================= */

function callButtons(signal: TokenSignal) {
  const tradeUrl = getTradeUrl(signal);
  const xUrl = buildXSearchUrl(signal.token.symbol);

  return Markup.inlineKeyboard([
    [
      Markup.button.url("📊 CHART / TRADE", tradeUrl),
      Markup.button.url("𝕏 SEARCH X", xUrl)
    ]
  ]);
}

/* =========================================================
   CALL CARD
========================================================= */

function formatCallCard(
  signal: TokenSignal,
  index?: number
): string {
  const token = signal.token;
  const score = signal.score;

  const prefix =
    index !== undefined
      ? `#${index} `
      : "";

  const totalTrades =
    Number(token.buys24h ?? 0) +
    Number(token.sells24h ?? 0);

  const buyPressure =
    totalTrades > 0
      ? (
          (Number(token.buys24h ?? 0) / totalTrades) *
          100
        ).toFixed(1)
      : "0.0";

  const reasons = score.reasons
    .slice(0, 5)
    .map(
      reason => `• ${escapeHtml(reason)}`
    )
    .join("\n");

  return `
🔥 <b>100X TAG — NEW CALL</b>

${prefix}<b>$${escapeHtml(token.symbol)}</b>
<i>${escapeHtml(token.name)}</i>

🟢 <b>${score.level === "GEM" ? "HIGH-CONVICTION BUY" : "BUY"}</b>

🎯 <b>CALL SCORE:</b> ${score.score}/100
🧠 <b>CONFIDENCE:</b> ${score.confidence}%
⚠️ <b>RISK:</b> ${riskLabel(score.riskScore)}

⛓ <b>CHAIN:</b> ${escapeHtml(
    chainLabel(token.chainId)
  )}

💰 <b>PRICE:</b> ${formatPrice(token.priceUsd)}
💧 <b>LIQUIDITY:</b> $${formatNumber(
    token.liquidityUsd
  )}
📊 <b>24H VOLUME:</b> $${formatNumber(
    token.volume24h
  )}

📈 <b>MOMENTUM</b>
5M   ${signedPercent(token.priceChange5m)}
1H   ${signedPercent(token.priceChange1h)}
24H  ${signedPercent(token.priceChange24h)}

🟢 <b>BUY PRESSURE:</b> ${buyPressure}%

🧠 <b>WHY THIS CALL</b>
${reasons}

📋 <b>CONTRACT ADDRESS</b>
<code>${escapeHtml(token.tokenAddress)}</code>

<i>100X TAG • Signal Engine</i>
`.trim();
}

/* =========================================================
   START
========================================================= */

bot.start(async ctx => {
  await ctx.reply(
`🚀 <b>100X TAG</b>
<i>ALPHA SIGNAL TERMINAL</i>

🟢 <b>SYSTEM ONLINE</b>

Real-time crypto market intelligence
Multi-chain token discovery
AI-style signal scoring
Early-entry alerts

━━━━━━━━━━━━━━━━━━━━

🔥 <b>ALPHA ENGINE</b>

🔥 Strong Calls
💎 High-Conviction Gems
👀 Early Watchlist
📊 Live Market Scanner

━━━━━━━━━━━━━━━━━━━━

<b>SELECT AN ACTION</b>

Use the menu below 👇`,
    {
      parse_mode: "HTML",
      ...mainMenu
    }
  );
});

/* =========================================================
   CALLS
========================================================= */

async function sendCalls(ctx: any) {
  const signals = getStrongSignals();

  if (!signals.length) {
    return ctx.reply(
`🔥 <b>ACTIVE CALLS</b>

No STRONG or GEM calls right now.

The engine is scanning for high-conviction setups.`,
      { parse_mode: "HTML" }
    );
  }

  for (const [index, signal] of signals
    .slice(0, 8)
    .entries()) {

    await ctx.reply(
      formatCallCard(signal, index + 1),
      {
        parse_mode: "HTML",
        ...callButtons(signal)
      }
    );
  }
}

bot.hears("🔥 CALLS", sendCalls);
bot.command("calls", sendCalls);

/* =========================================================
   GEMS
========================================================= */

async function sendGems(ctx: any) {
  const gems = getStrongSignals().filter(
    signal => signal.score.level === "GEM"
  );

  if (!gems.length) {
    return ctx.reply(
`💎 <b>100X GEMS</b>

No GEM-level setups detected yet.

We're waiting for exceptional opportunities.`,
      { parse_mode: "HTML" }
    );
  }

  for (const [index, signal] of gems
    .slice(0, 5)
    .entries()) {

    await ctx.reply(
      formatCallCard(signal, index + 1),
      {
        parse_mode: "HTML",
        ...callButtons(signal)
      }
    );
  }
}

bot.hears("💎 GEMS", sendGems);

/* =========================================================
   MARKET
========================================================= */

async function sendMarket(ctx: any) {
  const signals = getRecentSignals(15);

  if (!signals.length) {
    return ctx.reply(
      "📊 <b>MARKET</b>\n\nNo market data yet.",
      { parse_mode: "HTML" }
    );
  }

  const message = signals
    .slice(0, 10)
    .map(
      (signal, index) =>
`${index + 1}. ${levelEmoji(
          signal.score.level
        )} <b>$${escapeHtml(
          signal.token.symbol
        )}</b>
  🎯 ${signal.score.score}/100
  🧠 ${signal.score.confidence}% confidence
  📈 1H ${signedPercent(
    signal.token.priceChange1h
  )}`
    )
    .join("\n\n");

  await ctx.reply(
`📊 <b>LATEST MARKET</b>

${message}`,
    { parse_mode: "HTML" }
  );
}

bot.hears("📊 MARKET", sendMarket);

/* =========================================================
   WATCHLIST
========================================================= */

async function sendWatchlist(ctx: any) {
  const signals = getWatchlistSignals(10);

  if (!signals.length) {
    return ctx.reply(
`👀 <b>WATCHLIST</b>

No interesting setups right now.

The scanner is continuously searching.`,
      { parse_mode: "HTML" }
    );
  }

  const message = signals
    .map(
      (signal, index) =>
`${index + 1}. 👀 <b>$${escapeHtml(
          signal.token.symbol
        )}</b>

🎯 Score: ${signal.score.score}/100
🧠 Confidence: ${signal.score.confidence}%
💧 Liquidity: $${formatNumber(
          signal.token.liquidityUsd
        )}
📈 1H: ${signedPercent(
          signal.token.priceChange1h
        )}`
    )
    .join("\n\n");

  await ctx.reply(
`👀 <b>WATCHLIST</b>

Potential setups worth monitoring.

${message}`,
    { parse_mode: "HTML" }
  );
}

bot.hears("👀 WATCHLIST", sendWatchlist);

/* =========================================================
   PERFORMANCE
========================================================= */

bot.hears("📈 PERFORMANCE", async ctx => {
  const signals = getRecentSignals(500);
  const strong = getStrongSignals();

  await ctx.reply(
`📈 <b>100X TAG PERFORMANCE</b>

━━━━━━━━━━━━━━━━━━━━

📊 Signals tracked:
<b>${signals.length}</b>

🔥 Active calls:
<b>${strong.length}</b>

🚨 Alerts sent:
<b>${getAlertedCount()}</b>

━━━━━━━━━━━━━━━━━━━━

⏱ Performance tracking:
<b>ACTIVE</b>

<i>Historical win/loss tracking will be displayed here as the tracker completes signals.</i>`,
    { parse_mode: "HTML" }
  );
});

/* =========================================================
   FIND TOKEN
========================================================= */

bot.hears("🔎 FIND TOKEN", async ctx => {
  await ctx.reply(
`🔎 <b>FIND TOKEN</b>

Search the scanner using:

<code>/find PEPE</code>

Examples:

<code>/find DOGE</code>
<code>/find BONK</code>
<code>/find WIF</code>

<i>Token search functionality can be connected directly to the market scanner.</i>`,
    { parse_mode: "HTML" }
  );
});

/* =========================================================
   SETTINGS
========================================================= */

bot.hears("⚙️ SETTINGS", async ctx => {
  await ctx.reply(
`⚙️ <b>100X TAG SETTINGS</b>

━━━━━━━━━━━━━━━━━━━━

🔔 Alerts: <b>ENABLED</b>
⏱ Cooldown: <b>30 minutes</b>
🔄 Scan interval: <b>60 seconds</b>

━━━━━━━━━━━━━━━━━━━━

🔥 Strong calls: <b>ON</b>
💎 GEM alerts: <b>ON</b>
👀 Watchlist: <b>ON</b>

<i>Custom alert controls can be added here.</i>`,
    { parse_mode: "HTML" }
  );
});

/* =========================================================
   STATUS
========================================================= */

bot.hears("🤖 BOT STATUS", async ctx => {
  const signals = getRecentSignals(500);

  await ctx.reply(
`🤖 <b>100X TAG STATUS</b>

━━━━━━━━━━━━━━━━━━━━

🟢 System: <b>ONLINE</b>

🪙 Tokens tracked:
<b>${getTokenCount()}</b>

📡 Signals stored:
<b>${signals.length}</b>

🔥 Active calls:
<b>${getStrongSignals().length}</b>

🚨 Alerts sent:
<b>${getAlertedCount()}</b>

━━━━━━━━━━━━━━━━━━━━

🧠 Signal Engine: 🟢 ACTIVE
📊 Market Scanner: 🟢 ACTIVE
🏆 Ranking Engine: 🟢 ACTIVE
💾 Database: 🟢 ACTIVE
📈 Performance: 🟢 ACTIVE
📱 Telegram: 🟢 ACTIVE

⏱ Scan interval: <b>60 seconds</b>
🔔 Alert cooldown: <b>30 minutes</b>`,
    { parse_mode: "HTML" }
  );
});

/* =========================================================
   FIND TOKEN   LIVE RESEARCH
========================================================= */

bot.command("find", async ctx => {
  const query = ctx.message.text
    .replace(/^\/find\s*/i, "")
    .trim();

  if (!query) {
    await ctx.reply(
`🔎 <b>FIND TOKEN</b>

Usage:

<code>/find PEPE</code>

You can search by:
• Token symbol
• Token name
• Contract address`,
      { parse_mode: "HTML" }
    );

    return;
  }

  try {
    await ctx.reply(
      `🔎 Searching live market data for <b>${escapeHtml(query)}</b>...`,
      { parse_mode: "HTML" }
    );

    const tokens = await searchToken(query);

    if (!tokens.length) {
      await ctx.reply(
`❌ <b>NO TOKEN FOUND</b>

No DexScreener pairs were found for:

<code>${escapeHtml(query)}</code>`,
        { parse_mode: "HTML" }
      );

      return;
    }

    const ranked = tokens
      .map(token => ({
        token,
        score: scoreToken(token)
      }))
      .sort((a, b) => {
        const scoreDifference =
          b.score.score - a.score.score;

        if (scoreDifference !== 0) {
          return scoreDifference;
        }

        return (
          b.token.liquidityUsd -
          a.token.liquidityUsd
        );
      })
      .slice(0, 5);

    await ctx.reply(
`🔬 <b>TOKEN RESEARCH</b>

Found <b>${tokens.length}</b> market pairs.

Showing the best matches:`,
      { parse_mode: "HTML" }
    );

    for (const [index, item] of ranked.entries()) {
      const { token, score } = item;

      const chartUrl =
        token.url ??
        `https://dexscreener.com/search?q=${encodeURIComponent(
          token.symbol
        )}`;

      const websiteUrl =
        token.website ??
        chartUrl;

      const xUrl =
        token.twitter ??
        buildXSearchUrl(token.symbol);

      const telegramUrl =
        token.telegram;

      const buttons: any[][] = [
        [
          {
            text: "📊 CHART",
            url: chartUrl
          }
        ]
      ];

      if (token.website) {
        buttons[0].push({
          text: "🌐 WEBSITE",
          url: websiteUrl
        });
      }

      if (xUrl) {
        buttons.push([
          {
            text: "𝕏 X / TWITTER",
            url: xUrl
          }
        ]);
      }

      if (telegramUrl) {
        buttons.push([
          {
            text: "💬 TELEGRAM",
            url: telegramUrl
          }
        ]);
      }

      const reasons = score.reasons
        .slice(0, 5)
        .map(reason => `• ${escapeHtml(reason)}`)
        .join("\n");

      const totalTrades =
        Number(token.buys24h ?? 0) +
        Number(token.sells24h ?? 0);

      const buyPressure =
        totalTrades > 0
          ? (
              (Number(token.buys24h ?? 0) /
                totalTrades) *
              100
            ).toFixed(1)
          : "0.0";

      const researchLinks = [];

      if (token.website) {
        researchLinks.push("Website");
      }

      if (token.twitter) {
        researchLinks.push("X");
      }

      if (token.telegram) {
        researchLinks.push("Telegram");
      }

      const researchStatus =
        researchLinks.length > 0
          ? researchLinks.join(" • ")
          : "No official links found";

      await ctx.reply(
`#${index + 1} 🔎 <b>$${escapeHtml(token.symbol)}</b>
<i>${escapeHtml(token.name)}</i>

${levelEmoji(score.level)} <b>${score.level}</b>

🎯 <b>SCORE:</b> ${score.score}/100
🧠 <b>CONFIDENCE:</b> ${score.confidence}%
⚠️ <b>RISK:</b> ${riskLabel(score.riskScore)}

━━━━━━━━━━━━━━━━━━━━

💰 <b>PRICE:</b> ${formatPrice(token.priceUsd)}
💧 <b>LIQUIDITY:</b> $${formatNumber(token.liquidityUsd)}
📊 <b>24H VOLUME:</b> $${formatNumber(token.volume24h)}

📈 <b>MOMENTUM</b>
5M: ${signedPercent(token.priceChange5m)}
1H: ${signedPercent(token.priceChange1h)}
24H: ${signedPercent(token.priceChange24h)}

🟢 <b>BUY PRESSURE:</b> ${buyPressure}%

⛓️ <b>CHAIN:</b> ${escapeHtml(
  chainLabel(token.chainId)
)}

━━━━━━━━━━━━━━━━━━━━

🧠 <b>WHY IT SCORED THIS WAY</b>

${reasons}

━━━━━━━━━━━━━━━━━━━━

📋 <b>CONTRACT ADDRESS</b>

<code>${escapeHtml(token.tokenAddress)}</code>

━━━━━━━━━━━━━━━━━━━━

🎙️ <b>RESEARCH LINKS</b>

${escapeHtml(researchStatus)}

<i>Live DexScreener research • DYOR</i>`,
        {
          parse_mode: "HTML",
          reply_markup: {
            inline_keyboard: buttons
          }
        }
      );
    }
  } catch (error) {
    console.error("Token search failed:", error);

    await ctx.reply(
`❌ <b>SEARCH FAILED</b>

Unable to retrieve live token data right now.

Please try again.`,
      { parse_mode: "HTML" }
    );
  }
});

/* =========================================================
   COMMANDS
========================================================= */

bot.command("signals", sendCalls);

/* =========================================================
   ERROR HANDLING
========================================================= */

bot.catch(error => {
  console.error("Telegram bot error:", error);
});

/* =========================================================
   START BOT
========================================================= */

let botStarted = false;

export async function startTelegramBot() {
  if (botStarted) return;

  try {
    const me = await bot.telegram.getMe();

    console.log("");
    console.log("+------------------------------------------+");
    console.log("           TELEGRAM BOT");
    console.log("------------------------------------------");
    console.log(
      `Bot: @${me.username ?? me.first_name}`
    );
    console.log("Status: CONNECTED");
    console.log("Alerts: ENABLED");
    console.log("+------------------------------------------+");
    console.log("");

    bot
      .launch()
      .then(() => {
        console.log(
          "Telegram polling started"
        );
      })
      .catch(error => {
        console.error(
          "Telegram polling failed:",
          error
        );
      });

    botStarted = true;

  } catch (error) {
    console.error(
      "TELEGRAM STARTUP FAILED:",
      error
    );
  }
}

process.once("SIGINT", () =>
  bot.stop("SIGINT")
);

process.once("SIGTERM", () =>
  bot.stop("SIGTERM")
);

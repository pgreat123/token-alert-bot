import { bot } from "./bot";
import { TokenSignal } from "../types/token";
import { hasBeenAlerted, markAlerted } from "../storage/database";

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function chainLabel(chain: string): string {
  switch (chain.toLowerCase()) {
    case "robinhood": return "Robinhood Chain";
    case "solana": return "Solana";
    case "ethereum": return "Ethereum";
    case "bsc": return "BNB Chain";
    case "base": return "Base";
    default: return chain;
  }
}

function riskLabel(risk: number): string {
  if (risk < 20) return "🟢 LOW";
  if (risk < 40) return "🟡 MODERATE";
  if (risk < 60) return "🟠 HIGH";
  return "🔴 VERY HIGH";
}

function buildXUrl(symbol: string): string {
  return `https://x.com/search?q=%24${encodeURIComponent(symbol)}&src=typed_query`;
}

function calculateTargets(price: number) {
  return {
    target1: price * 1.20,
    target2: price * 1.40,
    target3: price * 1.75,
    stop: price * 0.85
  };
}

export async function sendTokenAlert(signal: TokenSignal): Promise<boolean> {
  const { token, score } = signal;

  if (!token?.tokenAddress) return false;

  if (score.level !== "STRONG" && score.level !== "GEM") {
    return false;
  }

  if (hasBeenAlerted(token.tokenAddress)) {
    return false;
  }

  const price = Number(token.priceUsd ?? 0);

  if (!Number.isFinite(price) || price <= 0) {
    return false;
  }

  const targets = calculateTargets(price);

  const buys = Number(token.buys24h ?? 0);
  const sells = Number(token.sells24h ?? 0);
  const totalTrades = buys + sells;

  const buyPressure =
    totalTrades > 0
      ? ((buys / totalTrades) * 100).toFixed(1)
      : "0.0";

  const dexUrl =
    token.url ??
    `https://dexscreener.com/search?q=${encodeURIComponent(token.symbol)}`;

  const xUrl = buildXUrl(token.symbol);

  const reasons = score.reasons
    .slice(0, 6)
    .map(reason => `• ${escapeHtml(reason)}`)
    .join("\n");

  const emoji = score.level === "GEM" ? "💎" : "🔥";

  const message =
`${emoji} <b>100X TAG — NEW CALL</b>

━━━━━━━━━━━━━━━━━━━━

<b>$${escapeHtml(token.symbol)}</b>
${escapeHtml(token.name)}

🟢 <b>BUY</b>

🎯 <b>CALL SCORE:</b> ${score.score}/100
🧠 <b>CONFIDENCE:</b> ${score.confidence}%
⚠️ <b>RISK:</b> ${riskLabel(score.riskScore)}

━━━━━━━━━━━━━━━━━━━━

💰 <b>ENTRY</b>
$${price}

🎯 <b>TARGET 1:</b> $${targets.target1.toPrecision(8)} (+20%)
🎯 <b>TARGET 2:</b> $${targets.target2.toPrecision(8)} (+40%)
🎯 <b>TARGET 3:</b> $${targets.target3.toPrecision(8)} (+75%)

🛑 <b>STOP:</b> $${targets.stop.toPrecision(8)} (-15%)

━━━━━━━━━━━━━━━━━━━━

🌐 <b>CHAIN:</b> ${chainLabel(token.chainId)}
💧 <b>LIQUIDITY:</b> $${Number(token.liquidityUsd ?? 0).toLocaleString()}
📊 <b>24H VOLUME:</b> $${Number(token.volume24h ?? 0).toLocaleString()}

📈 <b>MOMENTUM</b>
5M   ${Number(token.priceChange5m ?? 0).toFixed(2)}%
1H   ${Number(token.priceChange1h ?? 0).toFixed(2)}%
24H  ${Number(token.priceChange24h ?? 0).toFixed(2)}%

🟢 <b>BUY PRESSURE:</b> ${buyPressure}%

━━━━━━━━━━━━━━━━━━━━

🧠 <b>WHY THIS CALL</b>

${reasons}

━━━━━━━━━━━━━━━━━━━━

📋 <b>CONTRACT ADDRESS</b>

<code>${escapeHtml(token.tokenAddress)}</code>

━━━━━━━━━━━━━━━━━━━━

⚡ <b>100X TAG</b>
<i>Early signal. DYOR.</i>`;

  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!chatId) {
    throw new Error("TELEGRAM_CHAT_ID is missing from .env");
  }

  await bot.telegram.sendMessage(chatId, message, {
    parse_mode: "HTML",
    reply_markup: {
      inline_keyboard: [
        [
          {
            text: "📊 CHART / TRADE",
            url: dexUrl
          },
          {
            text: "𝕏 SEARCH X",
            url: xUrl
          }
        ],
        [
          {
            text: "📋 COPY CA",
            callback_data: `copy_ca:${token.tokenAddress}`
          }
        ]
      ]
    }
  });

  markAlerted(token.tokenAddress);

  console.log(
    `🔥 100X CALL SENT | ${token.symbol} | ${score.score}/100 | ${score.level}`
  );

  return true;
}


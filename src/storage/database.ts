import { Token, TokenSignal } from "../types/token";

const tokens = new Map<string, Token>();
const signals: TokenSignal[] = [];

const alertedTokens = new Map<string, number>();

const ALERT_COOLDOWN = 30 * 60 * 1000;
const MAX_SIGNALS = 500;

function getTokenKey(token: Token): string {
  const address = String(token.tokenAddress ?? "")
    .trim()
    .toLowerCase();

  if (address) {
    return `${token.chainId}:${address}`;
  }

  return `${token.chainId}:${token.symbol.toLowerCase()}`;
}

export function saveToken(token: Token) {
  tokens.set(getTokenKey(token), token);
}

export function saveSignal(signal: TokenSignal) {
  const key = getTokenKey(signal.token);

  // Remove the previous signal for this token so
  // Telegram always shows the latest market state.
  const existingIndex = signals.findIndex(
    item => getTokenKey(item.token) === key
  );

  if (existingIndex >= 0) {
    signals.splice(existingIndex, 1);
  }

  signals.push(signal);

  if (signals.length > MAX_SIGNALS) {
    signals.shift();
  }
}

export function getRecentSignals(
  limit = 10
): TokenSignal[] {
  return [...signals]
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}

export function getTopSignals(
  limit = 10
): TokenSignal[] {
  return [...signals]
    .sort((a, b) => {
      if (b.score.score !== a.score.score) {
        return b.score.score - a.score.score;
      }

      return b.score.confidence - a.score.confidence;
    })
    .slice(0, limit);
}

export function getStrongSignals(): TokenSignal[] {
  return getTopSignals(500).filter(
    signal =>
      signal.score.level === "STRONG" ||
      signal.score.level === "GEM"
  );
}

export function getWatchlistSignals(
  limit = 10
): TokenSignal[] {
  return getTopSignals(500)
    .filter(
      signal =>
        signal.score.level === "WATCH" ||
        signal.score.level === "INTERESTING"
    )
    .slice(0, limit);
}

export function getTokenCount(): number {
  return tokens.size;
}

export function getSignalCount(): number {
  return signals.length;
}

export function hasBeenAlerted(
  tokenAddress: string
): boolean {
  const lastAlert = alertedTokens.get(
    tokenAddress.toLowerCase()
  );

  if (!lastAlert) {
    return false;
  }

  return Date.now() - lastAlert < ALERT_COOLDOWN;
}

export function markAlerted(
  tokenAddress: string
) {
  alertedTokens.set(
    tokenAddress.toLowerCase(),
    Date.now()
  );
}

export function getAlertedCount(): number {
  return alertedTokens.size;
}

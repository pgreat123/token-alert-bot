import { Token, TokenSignal } from "../types/token";

function getTokenKey(signal: TokenSignal): string {
  const token = signal.token;

  const address = String(token.tokenAddress ?? "").trim().toLowerCase();

  if (address) {
    return `address:${address}`;
  }

  const chain = String(token.chainId ?? "unknown");
  const symbol = String(token.symbol ?? "").trim().toLowerCase();
  const name = String(token.name ?? "").trim().toLowerCase();
  const pair = String(token.pairAddress ?? "").trim().toLowerCase();

  if (symbol) return `symbol:${chain}:${symbol}`;
  if (name) return `name:${chain}:${name}`;
  if (pair) return `pair:${chain}:${pair}`;

  return `signal:${signal.id}`;
}

export function deduplicateSignals(
  signals: TokenSignal[]
): TokenSignal[] {
  const best = new Map<string, TokenSignal>();

  for (const signal of signals) {
    if (!signal || !signal.token || !signal.score) continue;

    const key = getTokenKey(signal);
    const existing = best.get(key);

    if (
      !existing ||
      signal.score.score > existing.score.score ||
      (
        signal.score.score === existing.score.score &&
        signal.score.confidence > existing.score.confidence
      )
    ) {
      best.set(key, signal);
    }
  }

  return Array.from(best.values()).sort((a, b) => {
    if (b.score.score !== a.score.score) {
      return b.score.score - a.score.score;
    }

    return b.score.confidence - a.score.confidence;
  });
}

export function analyzeAndRank(
  signals: TokenSignal[]
): TokenSignal[] {
  return deduplicateSignals(signals);
}

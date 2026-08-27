import { Token, TokenSignal } from "../types/token";
import { scoreToken } from "./scorer";
import { saveSignal, saveToken } from "../storage/database";

export function analyzeToken(token: Token): TokenSignal {
  saveToken(token);

  const score = scoreToken(token);

  const signal: TokenSignal = {
    id: `${token.chainId}-${token.tokenAddress}-${token.pairAddress}`,
    token,
    score,
    createdAt: Date.now(),
    alerted: false
  };

  saveSignal(signal);

  return signal;
}

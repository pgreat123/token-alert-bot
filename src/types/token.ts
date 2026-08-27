export type SignalLevel =
  | "IGNORE"
  | "WATCH"
  | "INTERESTING"
  | "STRONG"
  | "GEM";

export interface Token {
  chainId: string;
  pairAddress: string;
  tokenAddress: string;
  name: string;
  symbol: string;
  priceUsd: number;
  liquidityUsd: number;
  marketCapUsd?: number;
  volume24h: number;
  priceChange5m: number;
  priceChange1h: number;
  priceChange24h: number;
  buys24h: number;
  sells24h: number;
  dexId: string;
  url?: string;

  website?: string;
  twitter?: string;
  telegram?: string;
  description?: string;

  detectedAt: number;
}

export interface TokenScore {
  token: Token;
  score: number;
  level: SignalLevel;
  reasons: string[];

  volumeScore: number;
  liquidityScore: number;
  momentumScore: number;
  buyPressureScore: number;

  confidence: number;
  riskScore: number;
  marketQualityScore: number;
}

export interface TokenSignal {
  id: string;
  token: Token;
  score: TokenScore;
  createdAt: number;
  alerted: boolean;
}


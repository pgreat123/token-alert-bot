import { SignalLevel } from "../types/token";

export type PerformanceResult =
  | "PENDING"
  | "WIN"
  | "LOSS"
  | "NEUTRAL";

export interface SignalPerformance {
  signalId: string;

  tokenAddress: string;
  symbol: string;
  name: string;

  level: SignalLevel;
  score: number;

  entryPrice: number;
  createdAt: number;

  price5m?: number;
  change5m?: number;
  result5m?: PerformanceResult;

  price15m?: number;
  change15m?: number;
  result15m?: PerformanceResult;

  price1h?: number;
  change1h?: number;
  result1h?: PerformanceResult;

  bestGain: number;
  worstDrawdown: number;

  completed: boolean;
}

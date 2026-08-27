import { scoreToken } from "./src/signals/scorer";
import { Token } from "./src/types/token";

const tokens: Token[] = [
  {
    chainId: "solana",
    pairAddress: "early-pair",
    tokenAddress: "early-token",
    name: "Early Runner",
    symbol: "EARLY",
    priceUsd: 0.002,
    liquidityUsd: 75000,
    marketCapUsd: 900000,
    volume24h: 650000,
    priceChange5m: 6,
    priceChange1h: 14,
    priceChange24h: 38,
    buys24h: 650,
    sells24h: 350,
    dexId: "raydium",
    detectedAt: Date.now()
  },
  {
    chainId: "solana",
    pairAddress: "pump-pair",
    tokenAddress: "pump-token",
    name: "Already Pumped",
    symbol: "PUMP",
    priceUsd: 0.05,
    liquidityUsd: 120000,
    marketCapUsd: 5000000,
    volume24h: 3000000,
    priceChange5m: 45,
    priceChange1h: 180,
    priceChange24h: 650,
    buys24h: 900,
    sells24h: 300,
    dexId: "raydium",
    detectedAt: Date.now()
  },
  {
    chainId: "solana",
    pairAddress: "junk-pair",
    tokenAddress: "junk-token",
    name: "Low Quality Token",
    symbol: "JUNK",
    priceUsd: 0.0001,
    liquidityUsd: 15000,
    marketCapUsd: 200000,
    volume24h: 8000,
    priceChange5m: 2,
    priceChange1h: -8,
    priceChange24h: -20,
    buys24h: 8,
    sells24h: 20,
    dexId: "raydium",
    detectedAt: Date.now()
  }
];

for (const token of tokens) {
  const result = scoreToken(token);

  console.log("\n============================");
  console.log(`${token.symbol} RESULT`);
  console.log("============================");
  console.log("Score:", result.score);
  console.log("Level:", result.level);
  console.log("Confidence:", result.confidence);
  console.log("Risk:", result.riskScore);
  console.log("Quality:", result.marketQualityScore);
  console.log("Reasons:", result.reasons);
}

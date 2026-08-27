import { analyzeToken } from "../signals/signalEngine";
import {
  searchToken,
  getLatestTokens,
  getBoostedTokens
} from "./dexScreener";
import { Token, TokenSignal } from "../types/token";

function cleanTokens(tokens: Token[]): Token[] {
  const unique = new Map<string, Token>();

  for (const token of tokens) {
    const address = token.tokenAddress?.trim().toLowerCase();

    if (!address) continue;

    const liquidity = Number(token.liquidityUsd ?? 0);
    const volume = Number(token.volume24h ?? 0);
    const price = Number(token.priceUsd ?? 0);
    const buys = Number(token.buys24h ?? 0);
    const sells = Number(token.sells24h ?? 0);
    const trades = buys + sells;

    if (!Number.isFinite(price) || price <= 0) continue;

    // Minimum market quality.
    if (liquidity < 10_000) continue;
    if (volume < 5_000) continue;

    // Avoid markets with almost no trading activity.
    if (trades < 5) continue;

    const key = `${token.chainId.toLowerCase()}:${address}`;

    const existing = unique.get(key);

    // Keep the strongest pair for the same token.
    if (
      !existing ||
      liquidity > Number(existing.liquidityUsd ?? 0) ||
      (
        liquidity === Number(existing.liquidityUsd ?? 0) &&
        volume > Number(existing.volume24h ?? 0)
      )
    ) {
      unique.set(key, token);
    }
  }

  return [...unique.values()];
}

function deduplicateSignals(
  signals: TokenSignal[]
): TokenSignal[] {
  const unique = new Map<string, TokenSignal>();

  for (const signal of signals) {
    const address = signal.token.tokenAddress
      ?.trim()
      .toLowerCase();

    if (!address) continue;

    const key =
      `${signal.token.chainId.toLowerCase()}:${address}`;

    const existing = unique.get(key);

    if (
      !existing ||
      signal.score.score > existing.score.score ||
      (
        signal.score.score === existing.score.score &&
        signal.score.confidence > existing.score.confidence
      )
    ) {
      unique.set(key, signal);
    }
  }

  return [...unique.values()].sort(
    (a, b) =>
      b.score.score - a.score.score ||
      b.score.confidence - a.score.confidence
  );
}

export async function scanMarket(): Promise<TokenSignal[]> {
  console.log("\nStarting live market discovery...");

  const discovered: Token[] = [];

  // ----------------------------------------------------------
  // 1. Latest token profiles
  // ----------------------------------------------------------

  try {
    console.log("Discovering newly listed tokens...");

    const latest = await getLatestTokens();

    console.log(
      `Latest candidates: ${latest.length}`
    );

    discovered.push(...latest);
  } catch (error) {
    console.error(
      "Latest token discovery failed:",
      error
    );
  }

  // ----------------------------------------------------------
  // 2. DexScreener boosted tokens
  // ----------------------------------------------------------

  try {
    console.log("Discovering boosted/active tokens...");

    const boosted = await getBoostedTokens();

    console.log(
      `Boosted candidates: ${boosted.length}`
    );

    discovered.push(...boosted);
  } catch (error) {
    console.error(
      "Boosted token discovery failed:",
      error
    );
  }

  // ----------------------------------------------------------
  // 3. Broad market searches
  // ----------------------------------------------------------
  //
  // These are now secondary discovery sources.
  // They help catch established/high-activity tokens
  // while latest + boosted endpoints find newer candidates.
  // ----------------------------------------------------------

  const queries = [
    "new",
    "trending",
    "meme",
    "ai",
    "degen"
  ];

  for (const query of queries) {
    try {
      console.log(`Market discovery: ${query}`);

      const tokens = await searchToken(query);

      discovered.push(...tokens);
    } catch (error) {
      console.error(
        `Discovery failed for ${query}:`,
        error
      );
    }
  }

  console.log(
    `Raw market pairs discovered: ${discovered.length}`
  );

  // ----------------------------------------------------------
  // 4. Clean + deduplicate
  // ----------------------------------------------------------

  const cleaned = cleanTokens(discovered);

  console.log(
    `Unique quality tokens: ${cleaned.length}`
  );

  // ----------------------------------------------------------
  // 5. Score
  // ----------------------------------------------------------

  const signals = cleaned.map(token =>
    analyzeToken(token)
  );

  // ----------------------------------------------------------
  // 6. Final deduplication + ranking
  // ----------------------------------------------------------

  const ranked = deduplicateSignals(signals);

  console.log(
    `Unique ranked signals: ${ranked.length}`
  );

  // ----------------------------------------------------------
  // 7. Console preview
  // ----------------------------------------------------------

  console.log("\nTOP LIVE OPPORTUNITIES");

  for (const signal of ranked.slice(0, 15)) {
    console.log(
      `${signal.token.symbol} | ` +
      `${signal.token.chainId} | ` +
      `${signal.score.score}/100 | ` +
      `${signal.score.level} | ` +
      `Confidence ${signal.score.confidence}%`
    );
  }

  return ranked;
}




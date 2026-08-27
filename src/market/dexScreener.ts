import axios from "axios";

import { Token } from "../types/token";

interface DexPair {
  chainId: string;
  dexId: string;
  url?: string;
  pairAddress: string;

  baseToken: {
    address: string;
    name: string;
    symbol: string;
  };

  quoteToken?: {
    address: string;
    name: string;
    symbol: string;
  };

  priceUsd?: string;
  priceNative?: string;

  txns?: {
    m5?: {
      buys?: number;
      sells?: number;
    };
    h1?: {
      buys?: number;
      sells?: number;
    };
    h24?: {
      buys?: number;
      sells?: number;
    };
  };

  volume?: {
    h24?: number;
    h1?: number;
    h6?: number;
    m5?: number;
  };

  priceChange?: {
    m5?: number;
    h1?: number;
    h6?: number;
    h24?: number;
  };

  liquidity?: {
    usd?: number;
    base?: number;
    quote?: number;
  };

  fdv?: number;
  marketCap?: number;

  info?: {
    imageUrl?: string;
    header?: string;
    openGraph?: string;

    websites?: Array<{
      url?: string;
      label?: string;
    }>;

    socials?: Array<{
      url?: string;
      type?: string;
    }>;
  };
}

function toToken(pair: DexPair): Token {
  const websites = pair.info?.websites ?? [];
  const socials = pair.info?.socials ?? [];

  const website =
    websites.find(
      site => site.url && site.url.startsWith("http")
    )?.url;

  const twitter =
    socials.find(
      social =>
        social.type === "twitter" &&
        social.url
    )?.url;

  const telegram =
    socials.find(
      social =>
        social.type === "telegram" &&
        social.url
    )?.url;

  return {
    chainId: pair.chainId,
    pairAddress: pair.pairAddress,
    tokenAddress: pair.baseToken?.address ?? "",
    name: pair.baseToken?.name ?? "Unknown",
    symbol: pair.baseToken?.symbol ?? "UNKNOWN",

    priceUsd: Number(pair.priceUsd ?? 0),

    liquidityUsd: Number(
      pair.liquidity?.usd ?? 0
    ),

    marketCapUsd:
      pair.marketCap !== undefined
        ? Number(pair.marketCap)
        : pair.fdv !== undefined
          ? Number(pair.fdv)
          : undefined,

    volume24h: Number(
      pair.volume?.h24 ?? 0
    ),

    priceChange5m: Number(
      pair.priceChange?.m5 ?? 0
    ),

    priceChange1h: Number(
      pair.priceChange?.h1 ?? 0
    ),

    priceChange24h: Number(
      pair.priceChange?.h24 ?? 0
    ),

    buys24h: Number(
      pair.txns?.h24?.buys ?? 0
    ),

    sells24h: Number(
      pair.txns?.h24?.sells ?? 0
    ),

    dexId: pair.dexId,
    url: pair.url,

    website,
    twitter,
    telegram,

    detectedAt: Date.now()
  };
}

async function requestDexScreener(
  url: string
): Promise<DexPair[]> {
  const response = await axios.get(
    url,
    {
      timeout: 15000,
      headers: {
        "User-Agent": "token-alert-bot/1.0",
        "Accept": "application/json"
      }
    }
  );

  const pairs = response.data?.pairs ?? [];

  if (!Array.isArray(pairs)) {
    return [];
  }

  return pairs;
}

export async function searchToken(
  query: string
): Promise<Token[]> {
  const maxRetries = 3;

  for (
    let attempt = 1;
    attempt <= maxRetries;
    attempt++
  ) {
    try {
      console.log(
        `DexScreener search: ${query} ` +
        `(attempt ${attempt}/${maxRetries})`
      );

      const pairs = await requestDexScreener(
        `https://api.dexscreener.com/latest/dex/search/?q=${encodeURIComponent(query)}`
      );

      console.log(
        `DexScreener response: ${pairs.length} pairs`
      );

      return pairs.map(toToken);

    } catch (error: any) {
      console.log(
        `DexScreener search failed (${query}) ` +
        `[attempt ${attempt}/${maxRetries}]: ` +
        `${error?.code ?? error?.message ?? error}`
      );

      if (attempt < maxRetries) {
        await new Promise(
          resolve =>
            setTimeout(resolve, 1000 * attempt)
        );
      }
    }
  }

  return [];
}

export async function getLatestTokens(): Promise<Token[]> {
  try {
    console.log(
      "DexScreener: fetching latest token profiles..."
    );

    const response = await axios.get(
      "https://api.dexscreener.com/token-profiles/latest/v1",
      {
        timeout: 15000,
        headers: {
          "User-Agent": "token-alert-bot/1.0",
          "Accept": "application/json"
        }
      }
    );

    const profiles = Array.isArray(response.data)
      ? response.data
      : [];

    const results: Token[] = [];

    for (const profile of profiles) {
      if (!profile?.tokenAddress) continue;

      try {
        const pairs = await requestDexScreener(
          `https://api.dexscreener.com/latest/dex/tokens/${profile.tokenAddress}`
        );

        for (const pair of pairs) {
          results.push(
            toToken({
              ...pair,
              info: {
                ...(pair.info ?? {}),
                websites:
                  pair.info?.websites ??
                  (profile.url
                    ? [{ url: profile.url }]
                    : []),
                socials:
                  pair.info?.socials ?? []
              }
            })
          );
        }
      } catch {
        continue;
      }
    }

    console.log(
      `DexScreener: latest profiles produced ${results.length} pairs`
    );

    return results;

  } catch (error: any) {
    console.log(
      `DexScreener latest tokens failed: ` +
      `${error?.code ?? error?.message ?? error}`
    );

    return [];
  }
}

export async function getBoostedTokens(): Promise<Token[]> {
  try {
    console.log(
      "DexScreener: fetching boosted tokens..."
    );

    const response = await axios.get(
      "https://api.dexscreener.com/token-boosts/latest/v1",
      {
        timeout: 15000,
        headers: {
          "User-Agent": "token-alert-bot/1.0",
          "Accept": "application/json"
        }
      }
    );

    const boosts = Array.isArray(response.data)
      ? response.data
      : [];

    const results: Token[] = [];

    for (const boost of boosts) {
      if (!boost?.tokenAddress) continue;

      try {
        const pairs = await requestDexScreener(
          `https://api.dexscreener.com/latest/dex/tokens/${boost.tokenAddress}`
        );

        for (const pair of pairs) {
          results.push(toToken(pair));
        }
      } catch {
        continue;
      }
    }

    console.log(
      `DexScreener: boosted tokens produced ${results.length} pairs`
    );

    return results;

  } catch (error: any) {
    console.log(
      `DexScreener boosted tokens failed: ` +
      `${error?.code ?? error?.message ?? error}`
    );

    return [];
  }
}

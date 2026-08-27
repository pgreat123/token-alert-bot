import { TokenSignal } from "./types/token";

const RESET = "\x1b[0m";
const CYAN = "\x1b[36m";
const GREEN = "\x1b[32m";
const YELLOW = "\x1b[33m";
const RED = "\x1b[31m";
const MAGENTA = "\x1b[35m";
const WHITE = "\x1b[37m";
const DIM = "\x1b[2m";
const BOLD = "\x1b[1m";

function levelColor(level: string): string {
  switch (level) {
    case "GEM":
      return MAGENTA;
    case "STRONG":
      return RED;
    case "INTERESTING":
      return GREEN;
    case "WATCH":
      return YELLOW;
    default:
      return DIM;
  }
}

export function printHeader(): void {
  console.clear();

  console.log(
    `${CYAN}${BOLD}+------------------------------------------------------------+${RESET}`
  );
  console.log(
    `${CYAN}${BOLD}¦                 ?? TOKEN ALERT ENGINE                     ¦${RESET}`
  );
  console.log(
    `${CYAN}${BOLD}¦                 LIVE MARKET SCANNER                       ¦${RESET}`
  );
  console.log(
    `${CYAN}${BOLD}+------------------------------------------------------------+${RESET}`
  );
  console.log("");
}

export function printScanHeader(scanNumber: number): void {
  console.log(
    `${WHITE}${BOLD}+------------------------------------------------------------+${RESET}`
  );
  console.log(
    `${WHITE}${BOLD}¦  ?? SCAN #${String(scanNumber).padEnd(48)}¦${RESET}`
  );
  console.log(
    `${WHITE}${BOLD}+------------------------------------------------------------+${RESET}`
  );
}

export function printTopSignals(
  signals: TokenSignal[],
  rawPairs: number,
  qualityTokens: number
): void {
  console.log("");
  console.log(`${CYAN}${BOLD}?? MARKET SNAPSHOT${RESET}`);
  console.log(`   Raw pairs:       ${rawPairs}`);
  console.log(`   Quality tokens:  ${qualityTokens}`);
  console.log("");

  console.log(`${CYAN}${BOLD}?? TOP OPPORTUNITIES${RESET}`);
  console.log("------------------------------------------------------------");

  signals.slice(0, 10).forEach((signal, index) => {
    const token = signal.token;
    const score = signal.score;

    const color = levelColor(score.level);

    const symbol = String(token.symbol || token.name || "UNKNOWN")
      .slice(0, 12)
      .padEnd(12);

    const level = score.level.padEnd(12);

    console.log(
      `${WHITE}${String(index + 1).padStart(2)}.${RESET} ` +
      `${BOLD}${symbol}${RESET} ` +
      `${color}${String(score.score).padStart(3)}/100${RESET} ` +
      `${color}${level}${RESET} ` +
      `${DIM}Confidence ${score.confidence}%${RESET}`
    );
  });

  console.log("------------------------------------------------------------");
}

export function printStrongSignals(
  signals: TokenSignal[]
): void {
  const strong = signals.filter(
    s => s.score.level === "STRONG" || s.score.level === "GEM"
  );

  console.log("");

  if (strong.length === 0) {
    console.log(`${DIM}? No STRONG/GEM signals this scan.${RESET}`);
    return;
  }

  console.log(`${RED}${BOLD}?? ACTIONABLE SIGNALS${RESET}`);

  for (const signal of strong.slice(0, 5)) {
    console.log(
      `${levelColor(signal.score.level)}${levelColor(signal.score.level)}` +
      `${signal.token.symbol} — ${signal.score.score}/100 — ` +
      `${signal.score.level} — Confidence ${signal.score.confidence}%` +
      `${RESET}`
    );
  }
}

export function printScanComplete(
  signals: TokenSignal[],
  alertsSent: number
): void {
  const strong = signals.filter(
    s => s.score.level === "STRONG" || s.score.level === "GEM"
  ).length;

  console.log("");
  console.log(
    `${GREEN}${BOLD}? SCAN COMPLETE${RESET} ` +
    `| Strong: ${strong} ` +
    `| Alerts sent: ${alertsSent}`
  );

  console.log(
    `${DIM}Next scan in 60 seconds...${RESET}`
  );
}

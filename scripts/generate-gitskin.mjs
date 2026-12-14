#!/usr/bin/env node
/**
 * GitSkin Terminal SVG Generator
 * Zero-dependency generator producing cohesive, GitHub-safe Terminal/Hacker SVGs.
 *
 * Usage:
 *   node scripts/generate-gitskin.mjs            # Uses live GitHub API if username != YOUR_USERNAME, else fallback
 *   node scripts/generate-gitskin.mjs --fetch    # Force live fetch from GitHub REST API
 *   node scripts/generate-gitskin.mjs --theme=amber
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(ROOT_DIR, "gitskin.config.json");
const ASSETS_DIR = path.join(ROOT_DIR, "assets");

const FONT_MONO =
  "'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace";

const THEMES = {
  phosphor: {
    name: "PHOSPHOR_CRT",
    bg: "#070B09",
    surface: "#0C130F",
    surfaceAlt: "#101A14",
    border: "#1C3828",
    borderBright: "#00FF66",
    primary: "#00FF66",
    primarySoft: "#33D17A",
    accent: "#FFB000",
    accentSoft: "#FFC94D",
    text: "#D9F7E6",
    muted: "#628771",
    dim: "#294735",
    danger: "#FF5F56",
    warn: "#FFBD2E",
    ok: "#27C93F",
  },
  amber: {
    name: "AMBER_MAINFRAME",
    bg: "#0B0805",
    surface: "#140F0A",
    surfaceAlt: "#1A130C",
    border: "#3D2B16",
    borderBright: "#FFB000",
    primary: "#FFB000",
    primarySoft: "#FFC640",
    accent: "#00FF66",
    accentSoft: "#4DFF94",
    text: "#FFEBD2",
    muted: "#94744F",
    dim: "#4A351C",
    danger: "#FF5F56",
    warn: "#FFBD2E",
    ok: "#27C93F",
  },
  cyber: {
    name: "CYAN_MATRIX",
    bg: "#060A0F",
    surface: "#0B111A",
    surfaceAlt: "#0F1824",
    border: "#1A324A",
    borderBright: "#00F0FF",
    primary: "#00F0FF",
    primarySoft: "#52F7FF",
    accent: "#00FF66",
    accentSoft: "#59FF9C",
    text: "#DCF8FF",
    muted: "#5E8199",
    dim: "#1E3A52",
    danger: "#FF5F56",
    warn: "#FFBD2E",
    ok: "#27C93F",
  },
};

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncate(text, maxLen) {
  const str = String(text ?? "").trim();
  if (str.length <= maxLen) return str;
  return `${str.slice(0, Math.max(0, maxLen - 3)).trimEnd()}...`;
}

function formatCompact(num) {
  const n = Number(num) || 0;
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function computeRank(stars, repos, followers) {
  const score = stars * 3 + repos * 4 + followers * 2;
  if (score >= 2500) return { grade: "S+", pct: 96 };
  if (score >= 1000) return { grade: "S", pct: 90 };
  if (score >= 400) return { grade: "A+", pct: 82 };
  if (score >= 150) return { grade: "A", pct: 74 };
  if (score >= 50) return { grade: "B+", pct: 64 };
  return { grade: "B", pct: 54 };
}

function sharedDefs(t, idPrefix) {
  return `
  <defs>
    <pattern id="${idPrefix}-scanlines" width="4" height="4" patternUnits="userSpaceOnUse">
      <rect width="4" height="2" fill="#000000" fill-opacity="0.24"/>
    </pattern>
    <pattern id="${idPrefix}-grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <path d="M 24 0 L 0 0 0 24" fill="none" stroke="${t.dim}" stroke-width="0.6" stroke-opacity="0.35"/>
    </pattern>
    <linearGradient id="${idPrefix}-bar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${t.primary}"/>
      <stop offset="100%" stop-color="${t.accent}"/>
    </linearGradient>
    <linearGradient id="${idPrefix}-topglow" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${t.primary}" stop-opacity="0"/>
      <stop offset="50%" stop-color="${t.primary}" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="${t.accent}" stop-opacity="0"/>
    </linearGradient>
    <filter id="${idPrefix}-glow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="2.5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  <style>
    .mono { font-family: ${FONT_MONO}; }
    @keyframes blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0.12; } }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
    @keyframes sweep { 0% { transform: translateY(-10px); opacity: 0; } 20% { opacity: 0.35; } 80% { opacity: 0.35; } 100% { transform: translateY(270px); opacity: 0; } }
    .cursor { animation: blink 1.1s steps(1, end) infinite; }
    .pulse { animation: pulse 2.2s ease-in-out infinite; }
    .sweep { animation: sweep 7s linear infinite; }
    @media (prefers-reduced-motion: reduce) {
      .cursor, .pulse, .sweep { animation: none; }
    }
  </style>`;
}

function terminalFrame(width, height, title, rightLabel, t, idPrefix, showSweep = false) {
  return `
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="10" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="9.5" fill="url(#${idPrefix}-grid)"/>
  <!-- Terminal Header Bar -->
  <path d="M 1 10.5 Q 1 1 10.5 1 L ${width - 10.5} 1 Q ${width - 1} 1 ${width - 1} 10.5 L ${width - 1} 32 L 1 32 Z" fill="${t.surface}"/>
  <line x1="1" y1="32" x2="${width - 1}" y2="32" stroke="${t.border}" stroke-width="1"/>
  <rect x="40" y="31.5" width="${width - 80}" height="1" fill="url(#${idPrefix}-topglow)"/>
  <circle cx="20" cy="16.5" r="4.5" fill="${t.danger}" fill-opacity="0.85"/>
  <circle cx="36" cy="16.5" r="4.5" fill="${t.warn}" fill-opacity="0.85"/>
  <circle cx="52" cy="16.5" r="4.5" fill="${t.ok}" fill-opacity="0.85"/>
  <text x="${width / 2}" y="20.5" text-anchor="middle" class="mono" font-size="11.5" fill="${t.muted}" letter-spacing="0.6">${escapeXml(title)}</text>
  <text x="${width - 16}" y="20.5" text-anchor="end" class="mono" font-size="10.5" fill="${t.primarySoft}" opacity="0.85">${escapeXml(rightLabel)}</text>
  <!-- HUD Corner Brackets -->
  <path d="M 10 46 L 10 39 L 17 39" fill="none" stroke="${t.primary}" stroke-width="1.3" opacity="0.65"/>
  <path d="M ${width - 17} 39 L ${width - 10} 39 L ${width - 10} 46" fill="none" stroke="${t.primary}" stroke-width="1.3" opacity="0.65"/>
  <path d="M 10 ${height - 17} L 10 ${height - 10} L 17 ${height - 10}" fill="none" stroke="${t.primary}" stroke-width="1.3" opacity="0.65"/>
  <path d="M ${width - 17} ${height - 10} L ${width - 10} ${height - 10} L ${width - 10} ${height - 17}" fill="none" stroke="${t.primary}" stroke-width="1.3" opacity="0.65"/>
  ${showSweep ? `<rect class="sweep" x="1" y="32" width="${width - 2}" height="2" fill="${t.primary}" fill-opacity="0.18"/>` : ""}
  <rect x="1" y="32" width="${width - 2}" height="${height - 33}" rx="0" fill="url(#${idPrefix}-scanlines)" pointer-events="none"/>`;
}

function renderHeroSvg(config, stats, t) {
  const W = 880;
  const H = 276;
  const prompt = config.shellPrompt || `${config.username.toLowerCase()}@mainframe:~$`;
  const statusText = truncate(config.status || "ONLINE // BUILDING", 26);
  const displayName = truncate(config.displayName || config.username, 28);
  const role = truncate(config.role || "Software Engineer", 48);
  const location = truncate(config.location || "UTC+0", 24);
  const mission = truncate(config.bio?.mission || "", 68);
  const currently = truncate(config.bio?.currently || "", 68);
  const focus = truncate(config.bio?.focus || "", 68);
  const rank = computeRank(stats.totalStars, stats.publicRepos, stats.followers);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeXml(displayName)} Terminal Profile Hero">
  ${sharedDefs(t, "hero")}
  ${terminalFrame(W, H, `zsh — ssh ${config.handle || "dev@github"} — 80x24`, `SYS:${t.name}`, t, "hero", true)}

  <!-- Prompt Line -->
  <text x="28" y="60" class="mono" font-size="12.5" fill="${t.primary}" font-weight="700">${escapeXml(prompt)}</text>
  <text x="${28 + prompt.length * 7.6 + 10}" y="60" class="mono" font-size="12.5" fill="${t.text}">neofetch --profile --live</text>

  <!-- Left Identity Block -->
  <text x="28" y="96" class="mono" font-size="27" font-weight="800" fill="${t.primary}" filter="url(#hero-glow)" letter-spacing="0.5">${escapeXml(displayName.toUpperCase())}</text>
  <text x="28" y="119" class="mono" font-size="13" fill="${t.accent}" font-weight="600">&gt; ${escapeXml(role)}</text>

  <!-- Live Status Pill -->
  <rect x="28" y="133" width="${Math.max(180, statusText.length * 7.1 + 36)}" height="24" rx="4" fill="${t.surfaceAlt}" stroke="${t.borderBright}" stroke-opacity="0.55" stroke-width="1"/>
  <circle class="pulse" cx="42" cy="145" r="4" fill="${t.primary}"/>
  <text x="54" y="149" class="mono" font-size="11" fill="${t.primarySoft}" font-weight="700" letter-spacing="0.8">${escapeXml(statusText)}</text>

  <!-- Bio Key/Values -->
  <text x="28" y="182" class="mono" font-size="11.5" fill="${t.muted}">MISSION   :</text>
  <text x="114" y="182" class="mono" font-size="11.5" fill="${t.text}">${escapeXml(mission)}</text>

  <text x="28" y="203" class="mono" font-size="11.5" fill="${t.muted}">CURRENTLY :</text>
  <text x="114" y="203" class="mono" font-size="11.5" fill="${t.text}">${escapeXml(currently)}</text>

  <text x="28" y="224" class="mono" font-size="11.5" fill="${t.muted}">FOCUS     :</text>
  <text x="114" y="224" class="mono" font-size="11.5" fill="${t.text}">${escapeXml(focus)}</text>

  <!-- Right System Box -->
  <rect x="634" y="48" width="220" height="196" rx="6" fill="${t.surface}" stroke="${t.border}" stroke-width="1"/>
  <text x="650" y="70" class="mono" font-size="11" fill="${t.primary}" font-weight="700" letter-spacing="1">[NODE_TELEMETRY]</text>
  <line x1="650" y1="78" x2="838" y2="78" stroke="${t.border}" stroke-width="1"/>

  <text x="650" y="99" class="mono" font-size="11" fill="${t.muted}">USER</text>
  <text x="838" y="99" text-anchor="end" class="mono" font-size="11" fill="${t.text}">@${escapeXml(truncate(config.username, 16))}</text>

  <text x="650" y="120" class="mono" font-size="11" fill="${t.muted}">LOC</text>
  <text x="838" y="120" text-anchor="end" class="mono" font-size="11" fill="${t.text}">${escapeXml(truncate(location, 18))}</text>

  <text x="650" y="141" class="mono" font-size="11" fill="${t.muted}">UPTIME</text>
  <text x="838" y="141" text-anchor="end" class="mono" font-size="11" fill="${t.primarySoft}">${stats.accountYears} ${stats.accountYears === 1 ? "yr" : "yrs"} on GitHub</text>

  <text x="650" y="162" class="mono" font-size="11" fill="${t.muted}">REPOS</text>
  <text x="838" y="162" text-anchor="end" class="mono" font-size="11" fill="${t.text}">${stats.publicRepos} public</text>

  <text x="650" y="183" class="mono" font-size="11" fill="${t.muted}">RANK</text>
  <text x="838" y="183" text-anchor="end" class="mono" font-size="11.5" fill="${t.accent}" font-weight="700">CLASS_${rank.grade}</text>

  <line x1="650" y1="198" x2="838" y2="198" stroke="${t.border}" stroke-width="1"/>
  <text x="650" y="218" class="mono" font-size="10.5" fill="${t.muted}">SIGNAL</text>
  <!-- Signal Bars -->
  <rect x="760" y="213" width="6" height="6" rx="1" fill="${t.primary}"/>
  <rect x="770" y="210" width="6" height="9" rx="1" fill="${t.primary}"/>
  <rect x="780" y="207" width="6" height="12" rx="1" fill="${t.primary}"/>
  <rect x="790" y="204" width="6" height="15" rx="1" fill="${t.primary}"/>
  <rect x="800" y="201" width="6" height="18" rx="1" fill="${t.accent}"/>
  <text x="838" y="218" text-anchor="end" class="mono" font-size="10.5" fill="${t.primary}">100%</text>

  <!-- Bottom Active Prompt -->
  <text x="28" y="255" class="mono" font-size="12" fill="${t.primary}">${escapeXml(prompt)}</text>
  <rect class="cursor" x="${28 + prompt.length * 7.2 + 8}" y="244" width="8" height="13" fill="${t.primary}"/>
</svg>`;
}

function renderStatsSvg(config, stats, t) {
  const W = 880;
  const H = 224;
  const rank = computeRank(stats.totalStars, stats.publicRepos, stats.followers);
  const langs = stats.languages.slice(0, 5);

  const metrics = [
    { label: "TOTAL STARS", value: formatCompact(stats.totalStars), color: t.accent },
    { label: "PUBLIC REPOS", value: formatCompact(stats.publicRepos), color: t.primary },
    { label: "FOLLOWERS", value: formatCompact(stats.followers), color: t.primarySoft },
    { label: "TOTAL FORKS", value: formatCompact(stats.totalForks), color: t.text },
    { label: "RECENT PUSHES", value: `${stats.recentCommits} (30d)`, color: t.primary },
    { label: "TRUST SCORE", value: `${rank.pct}/100 [${rank.grade}]`, color: t.accent },
  ];

  const metricRows = metrics
    .map((m, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 28 + col * 204;
      const y = 78 + row * 44;
      return `
  <rect x="${x}" y="${y}" width="190" height="36" rx="5" fill="${t.surface}" stroke="${t.border}" stroke-width="1"/>
  <text x="${x + 12}" y="${y + 14}" class="mono" font-size="9.5" fill="${t.muted}" letter-spacing="0.8">${m.label}</text>
  <text x="${x + 12}" y="${y + 29}" class="mono" font-size="13" fill="${m.color}" font-weight="700">${escapeXml(m.value)}</text>`;
    })
    .join("");

  const langRows = langs
    .map((lang, idx) => {
      const y = 78 + idx * 27;
      const barMax = 212;
      const barW = Math.max(8, Math.round((lang.percent / 100) * barMax));
      return `
  <text x="462" y="${y + 11}" class="mono" font-size="11.5" fill="${t.text}">${escapeXml(truncate(lang.name, 14))}</text>
  <rect x="572" y="${y + 2}" width="${barMax}" height="10" rx="2" fill="${t.surfaceAlt}" stroke="${t.border}" stroke-width="0.8"/>
  <rect x="572" y="${y + 2}" width="${barW}" height="10" rx="2" fill="${idx === 0 ? `url(#stats-bar)` : idx === 1 ? t.primarySoft : idx === 2 ? t.accent : t.muted}"/>
  <text x="852" y="${y + 11}" text-anchor="end" class="mono" font-size="11" fill="${t.primarySoft}">${lang.percent.toFixed(1)}%</text>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="GitHub System Telemetry and Language Distribution">
  ${sharedDefs(t, "stats")}
  ${terminalFrame(W, H, `telemetry.sh — @${config.username}`, `LIVE_METRICS`, t, "stats")}

  <!-- Left Header -->
  <text x="28" y="60" class="mono" font-size="12" fill="${t.primary}" font-weight="700">$ sysctl -a | grep github.telemetry</text>
  ${metricRows}

  <!-- Vertical Divider -->
  <line x1="442" y1="48" x2="442" y2="${H - 18}" stroke="${t.border}" stroke-width="1" stroke-dasharray="3 3"/>

  <!-- Right Header -->
  <text x="462" y="60" class="mono" font-size="12" fill="${t.accent}" font-weight="700">$ lsblk --languages --top=5</text>
  ${langRows}
</svg>`;
}

function renderProjectsSvg(config, stats, t) {
  const W = 880;
  const H = 264;
  const repos = stats.featuredRepos.slice(0, 4);

  const cards = repos
    .map((repo, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 28 + col * 418;
      const y = 76 + row * 86;
      const cardW = 406;
      const cardH = 74;
      const pid = `PID:${1042 + idx * 17}`;
      const lang = truncate(repo.language || "Code", 12);
      const desc = truncate(repo.description || "Open-source module.", 50);

      return `
  <rect x="${x}" y="${y}" width="${cardW}" height="${cardH}" rx="6" fill="${t.surface}" stroke="${t.border}" stroke-width="1"/>
  <rect x="${x}" y="${y + 10}" width="3" height="54" rx="1.5" fill="${idx % 2 === 0 ? t.primary : t.accent}"/>
  <text x="${x + 14}" y="${y + 22}" class="mono" font-size="13" fill="${t.primary}" font-weight="700">&gt;_ ${escapeXml(truncate(repo.name, 26))}</text>
  <text x="${x + cardW - 14}" y="${y + 21}" text-anchor="end" class="mono" font-size="10" fill="${t.muted}">${pid}</text>
  <text x="${x + 14}" y="${y + 42}" class="mono" font-size="11" fill="${t.text}">${escapeXml(desc)}</text>
  <circle cx="${x + 19}" cy="${y + 58}" r="3.5" fill="${t.accent}"/>
  <text x="${x + 28}" y="${y + 62}" class="mono" font-size="10.5" fill="${t.primarySoft}">${escapeXml(lang)}</text>
  <text x="${x + cardW - 92}" y="${y + 62}" text-anchor="end" class="mono" font-size="10.5" fill="${t.accent}">★ ${formatCompact(repo.stars)}</text>
  <text x="${x + cardW - 14}" y="${y + 62}" text-anchor="end" class="mono" font-size="10.5" fill="${t.muted}">⑂ ${formatCompact(repo.forks)}</text>`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Pinned Repositories Process Table">
  ${sharedDefs(t, "proj")}
  ${terminalFrame(W, H, `ps aux --sort=-stars — active repositories`, `${repos.length} PROCESSES`, t, "proj")}

  <text x="28" y="58" class="mono" font-size="12" fill="${t.primary}" font-weight="700">$ gh repo list ${escapeXml(config.username)} --limit 4 --sort stars</text>
  ${cards}
</svg>`;
}

function renderTechMatrixSvg(config, t) {
  const W = 880;
  const rowsData = (config.stack || []).slice(0, 4);
  const rowHeight = 32;
  const H = 74 + rowsData.length * rowHeight + 12;

  const rows = rowsData
    .map((group, rowIdx) => {
      const y = 70 + rowIdx * rowHeight;
      const cat = escapeXml(truncate(group.category, 12));
      let cursorX = 148;
      const pills = (group.items || [])
        .map((item) => {
          const label = truncate(item, 18);
          const pillW = Math.ceil(label.length * 7.2) + 20;
          if (cursorX + pillW > W - 24) return "";
          const el = `
    <rect x="${cursorX}" y="${y - 14}" width="${pillW}" height="22" rx="4" fill="${t.surface}" stroke="${rowIdx % 2 === 0 ? t.borderBright : t.border}" stroke-opacity="0.6" stroke-width="1"/>
    <text x="${cursorX + pillW / 2}" y="${y + 1}" text-anchor="middle" class="mono" font-size="11" fill="${rowIdx % 2 === 0 ? t.text : t.primarySoft}">${escapeXml(label)}</text>`;
          cursorX += pillW + 8;
          return el;
        })
        .join("");

      return `
  <text x="28" y="${y + 1}" class="mono" font-size="11" fill="${t.accent}" font-weight="700">[${cat}]</text>
  ${pills}`;
    })
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Loaded Tech Stack Kernel Modules">
  ${sharedDefs(t, "stack")}
  ${terminalFrame(W, H, `lsmod | grep tech_stack`, `KERNEL_READY`, t, "stack")}

  <text x="28" y="52" class="mono" font-size="12" fill="${t.primary}" font-weight="700">$ cat /proc/modules --format=matrix</text>
  ${rows}
</svg>`;
}

function renderFooterSvg(config, stats, t) {
  const W = 880;
  const H = 82;
  const syncStamp = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  const prompt = config.shellPrompt || `${config.username.toLowerCase()}@mainframe:~$`;
  const cmd = `echo "Open to collaborations & high-impact engineering"`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Terminal Footer Signal">
  ${sharedDefs(t, "foot")}
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="8" fill="${t.bg}" stroke="${t.border}" stroke-width="1"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="7.5" fill="url(#foot-scanlines)"/>
  <line x1="20" y1="1" x2="${W - 20}" y2="1" stroke="url(#foot-topglow)" stroke-width="1"/>

  <text x="24" y="34" class="mono" font-size="12" fill="${t.primary}" font-weight="700">${escapeXml(prompt)}</text>
  <text x="${24 + prompt.length * 7.2 + 10}" y="34" class="mono" font-size="12" fill="${t.text}">${escapeXml(cmd)}</text>
  <rect class="cursor" x="${24 + (prompt.length + cmd.length) * 7.2 + 16}" y="23" width="8" height="13" fill="${t.primary}"/>

  <text x="24" y="61" class="mono" font-size="10.5" fill="${t.muted}">SOURCE: ${escapeXml(stats.sourceLabel)}</text>
  <text x="${W - 24}" y="61" text-anchor="end" class="mono" font-size="10.5" fill="${t.primarySoft}">LAST_SYNC: ${escapeXml(syncStamp)}</text>
</svg>`;
}

async function fetchGitHubStats(username, fallback, descriptionOverrides = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "gitskin-terminal-generator",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, { headers });
  if (!userRes.ok) {
    throw new Error(`GitHub user lookup failed (${userRes.status})`);
  }
  const user = await userRes.json();

  const reposRes = await fetch(
    `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=updated`,
    { headers }
  );
  if (!reposRes.ok) {
    throw new Error(`GitHub repos lookup failed (${reposRes.status})`);
  }
  const repos = await reposRes.json();

  const ownRepos = repos.filter((r) => !r.fork);
  const projectRepos = ownRepos.filter((r) => r.name.toLowerCase() !== username.toLowerCase());
  const totalStars = ownRepos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0);
  const totalForks = ownRepos.reduce((sum, r) => sum + (r.forks_count || 0), 0);

  const langCounts = new Map();
  for (const repo of ownRepos) {
    if (!repo.language) continue;
    langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
  }
  const totalLangRepos = [...langCounts.values()].reduce((a, b) => a + b, 0) || 1;
  const languages = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({
      name,
      count,
      percent: (count / totalLangRepos) * 100,
    }));

  const featuredRepos = [...projectRepos]
    .sort((a, b) => {
      const starDiff = (b.stargazers_count || 0) - (a.stargazers_count || 0);
      if (starDiff !== 0) return starDiff;
      const aHasDesc = Boolean(a.description && a.description.trim().length > 8);
      const bHasDesc = Boolean(b.description && b.description.trim().length > 8);
      if (aHasDesc !== bHasDesc) return bHasDesc ? 1 : -1;
      return new Date(b.pushed_at) - new Date(a.pushed_at);
    })
    .slice(0, 4)
    .map((r) => ({
      name: r.name,
      description:
        descriptionOverrides[r.name] ||
        (r.description && r.description.trim().length > 8 ? r.description : null) ||
        `${r.language || "Software"} project by @${username}.`,
      language: r.language || "Markdown",
      stars: r.stargazers_count || 0,
      forks: r.forks_count || 0,
    }));

  const createdYear = new Date(user.created_at).getUTCFullYear();
  const accountYears = Math.max(1, new Date().getUTCFullYear() - createdYear);

  let recentCommits = fallback.recentCommits || 0;
  try {
    const eventsRes = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100`,
      { headers }
    );
    if (eventsRes.ok) {
      const events = await eventsRes.json();
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      recentCommits = events
        .filter((e) => e.type === "PushEvent" && new Date(e.created_at).getTime() >= cutoff)
        .reduce((sum, e) => sum + (e.payload?.size || e.payload?.commits?.length || 1), 0);
    }
  } catch {
    // Keep fallback recentCommits if events lookup is unavailable
  }

  return {
    publicRepos: user.public_repos ?? fallback.publicRepos,
    followers: user.followers ?? fallback.followers,
    following: user.following ?? fallback.following,
    totalStars,
    totalForks,
    recentCommits,
    accountYears,
    languages: languages.length > 0 ? languages : fallback.languages,
    featuredRepos: featuredRepos.length > 0 ? featuredRepos : fallback.featuredRepos,
    sourceLabel: `GITHUB_API_LIVE (@${username})`,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const forceFetch = args.includes("--fetch");
  const themeArg = args.find((a) => a.startsWith("--theme="))?.split("=")[1];

  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  const themeKey = themeArg || config.theme || "phosphor";
  const theme = THEMES[themeKey] || THEMES.phosphor;

  let stats = {
    ...config.fallbackStats,
    sourceLabel: "CONFIG_SNAPSHOT (set username in gitskin.config.json for live sync)",
  };

  const hasRealUsername = config.username && config.username !== "YOUR_USERNAME";
  if (hasRealUsername || forceFetch) {
    try {
      console.log(`Fetching live GitHub telemetry for @${config.username}...`);
      stats = await fetchGitHubStats(
        config.username,
        config.fallbackStats,
        config.repoDescriptionOverrides || {}
      );
    } catch (err) {
      console.warn(`Live GitHub fetch skipped (${err.message}); using config fallbackStats.`);
    }
  }

  fs.mkdirSync(ASSETS_DIR, { recursive: true });

  const outputs = {
    "hero-terminal.svg": renderHeroSvg(config, stats, theme),
    "stats-telemetry.svg": renderStatsSvg(config, stats, theme),
    "projects-grid.svg": renderProjectsSvg(config, stats, theme),
    "tech-matrix.svg": renderTechMatrixSvg(config, theme),
    "footer-signal.svg": renderFooterSvg(config, stats, theme),
  };

  for (const [filename, svg] of Object.entries(outputs)) {
    const outPath = path.join(ASSETS_DIR, filename);
    fs.writeFileSync(outPath, svg, "utf8");
    console.log(`Generated ${path.relative(ROOT_DIR, outPath)}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const PASSWORD_HASH_PREFIX = "scrypt";
const PASSWORD_KEY_LENGTH = 64;

export interface BotConfig {
  webPort: number;
  locale: "zh" | "en";
  theme: "dark" | "light";
  commandPrefix: string;
  commandAliases: Record<string, string>;
  neteaseApiPort: number;
  qqMusicApiPort: number;
  /**
   * Deprecated legacy field kept only for migration compatibility.
   * New passwords must be stored in adminPasswordHash and this field should
   * be empty so production passwords are never compared or persisted in plain text.
   */
  adminPassword: string;
  /** scrypt password hash encoded as `scrypt:<salt-hex>:<hash-hex>`. */
  adminPasswordHash: string;
  adminGroups: number[];
  autoReturnDelay: number;
  autoPauseOnEmpty: boolean;
  idleTimeoutMinutes: number;
  // Public base URL used when generating share links (e.g. the bot专属链接).
  // Leave empty to use the browser's current origin. Example:
  //   "https://music.example.com" or "http://1.2.3.4:3000"
  publicUrl: string;
  // When true, Express trusts X-Forwarded-* headers from a reverse proxy
  // (nginx/Caddy/Cloudflare). Required for correct protocol/host detection
  // behind HTTPS-terminating proxies.
  trustProxy: boolean;
}

export function getDefaultConfig(): BotConfig {
  return {
    webPort: 3000,
    locale: "zh",
    theme: "dark",
    commandPrefix: "!",
    commandAliases: { p: "play", s: "skip", n: "next" },
    neteaseApiPort: 3001,
    qqMusicApiPort: 3200,
    adminPassword: "",
    adminPasswordHash: "",
    adminGroups: [],
    autoReturnDelay: 300,
    autoPauseOnEmpty: true,
    idleTimeoutMinutes: 0,
    publicUrl: "",
    trustProxy: false,
  };
}

export function hashAdminPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, PASSWORD_KEY_LENGTH).toString("hex");
  return `${PASSWORD_HASH_PREFIX}:${salt}:${hash}`;
}

export function verifyAdminPassword(password: string, storedHash: string): boolean {
  const [prefix, salt, hashHex] = storedHash.split(":");
  if (prefix !== PASSWORD_HASH_PREFIX || !salt || !hashHex) return false;

  try {
    const actual = Buffer.from(hashHex, "hex");
    const expected = scryptSync(password, salt, actual.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function hasAdminPassword(config: BotConfig): boolean {
  return Boolean(config.adminPasswordHash);
}

export function setAdminPassword(config: BotConfig, password: string): void {
  const trimmed = password.trim();
  if (trimmed.length < 8) {
    throw new Error("admin password must be at least 8 characters");
  }
  config.adminPasswordHash = hashAdminPassword(trimmed);
  config.adminPassword = "";
}

export function checkAdminPassword(config: BotConfig, password: string): boolean {
  if (!config.adminPasswordHash) return false;
  return verifyAdminPassword(password, config.adminPasswordHash);
}

export function loadConfig(path: string): BotConfig {
  const defaults = getDefaultConfig();
  try {
    const raw = readFileSync(path, "utf-8");
    const partial = JSON.parse(raw) as Partial<BotConfig>;
    const config = { ...defaults, ...partial };

    // One-way migration from the historical plain-text adminPassword field.
    // After migration the in-memory config no longer contains the clear-text
    // value; saveConfig() also persists the sanitized representation.
    if (!config.adminPasswordHash && config.adminPassword) {
      setAdminPassword(config, config.adminPassword);
      saveConfig(path, config);
    } else if (config.adminPassword) {
      config.adminPassword = "";
      saveConfig(path, config);
    } else {
      config.adminPassword = "";
    }

    return config;
  } catch {
    return defaults;
  }
}

export function saveConfig(path: string, config: BotConfig): void {
  mkdirSync(dirname(path), { recursive: true });
  const persisted: BotConfig = { ...config, adminPassword: "" };
  writeFileSync(path, JSON.stringify(persisted, null, 2), "utf-8");
}

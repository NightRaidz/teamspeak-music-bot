import { describe, it, expect, afterEach } from "vitest";
import { join } from "node:path";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { checkAdminPassword, getDefaultConfig, loadConfig, saveConfig, setAdminPassword } from "./config.js";

describe("config", () => {
  const dirs: string[] = [];

  function makeTmpDir(): string {
    const dir = mkdtempSync(join(tmpdir(), "tsmusicbot-test-"));
    dirs.push(dir);
    return dir;
  }

  afterEach(() => {
    for (const d of dirs) {
      rmSync(d, { recursive: true, force: true });
    }
    dirs.length = 0;
  });

  it("returns default config when file does not exist", () => {
    const config = loadConfig("/nonexistent/path/config.json");
    expect(config).toEqual(getDefaultConfig());
  });

  it("creates config file on save", () => {
    const dir = makeTmpDir();
    const path = join(dir, "sub", "config.json");
    const config = getDefaultConfig();
    saveConfig(path, config);

    const loaded = loadConfig(path);
    expect(loaded).toEqual(config);
  });

  it("migrates legacy plain-text adminPassword to adminPasswordHash", () => {
    const dir = makeTmpDir();
    const path = join(dir, "config.json");
    writeFileSync(path, JSON.stringify({ adminPassword: "legacy password" }), "utf-8");

    const loaded = loadConfig(path);

    expect(loaded.adminPassword).toBe("");
    expect(loaded.adminPasswordHash).toMatch(/^scrypt:/);
    expect(checkAdminPassword(loaded, "legacy password")).toBe(true);
    expect(loadConfig(path).adminPassword).toBe("");
  });

  it("stores new admin passwords as hashes only", () => {
    const config = getDefaultConfig();

    setAdminPassword(config, "super secret password");

    expect(config.adminPassword).toBe("");
    expect(config.adminPasswordHash).toMatch(/^scrypt:/);
    expect(checkAdminPassword(config, "super secret password")).toBe(true);
    expect(checkAdminPassword(config, "wrong password")).toBe(false);
  });

  it("merges partial config with defaults", () => {
    const dir = makeTmpDir();
    const path = join(dir, "config.json");

    // Save a partial config by writing only some fields
    const partial = { webPort: 8080, locale: "en" };
    writeFileSync(path, JSON.stringify(partial), "utf-8");

    const loaded = loadConfig(path);
    expect(loaded.webPort).toBe(8080);
    expect(loaded.locale).toBe("en");
    // defaults should fill in the rest
    expect(loaded.theme).toBe("dark");
    expect(loaded.commandPrefix).toBe("!");
    expect(loaded.autoPauseOnEmpty).toBe(true);
  });
});

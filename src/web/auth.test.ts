import { describe, expect, it } from "vitest";
import type { Request, Response } from "express";
import { join } from "node:path";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { createWebAuthController } from "./auth.js";
import { getDefaultConfig, setAdminPassword } from "../data/config.js";

function mockReq(body: Record<string, unknown> = {}, headers: Record<string, string> = {}, path = "/protected"): Request {
  return {
    body,
    path,
    baseUrl: "/api/bot",
    get(name: string) {
      return headers[name.toLowerCase()];
    },
  } as unknown as Request;
}

function mockRes(): Response & { statusCodeValue: number; jsonValue: unknown } {
  const res: any = {
    statusCodeValue: 200,
    jsonValue: undefined,
    status(code: number) {
      this.statusCodeValue = code;
      return this;
    },
    json(value: unknown) {
      this.jsonValue = value;
      return this;
    },
  };
  return res as Response & { statusCodeValue: number; jsonValue: unknown };
}

describe("web admin auth", () => {
  it("rejects protected API access without a token", () => {
    const config = getDefaultConfig();
    setAdminPassword(config, "correct horse battery staple");
    const auth = createWebAuthController(config, "/tmp/config.json");
    const res = mockRes();
    let nextCalled = false;

    auth.middleware(mockReq(), res, () => { nextCalled = true; });

    expect(nextCalled).toBe(false);
    expect(res.statusCodeValue).toBe(401);
    expect(res.jsonValue).toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("rejects an incorrect admin password", () => {
    const config = getDefaultConfig();
    setAdminPassword(config, "correct horse battery staple");
    const auth = createWebAuthController(config, "/tmp/config.json");
    const res = mockRes();

    auth.login(mockReq({ password: "wrong password" }), res);

    expect(res.statusCodeValue).toBe(401);
    expect(res.jsonValue).toMatchObject({ code: "INVALID_PASSWORD" });
  });

  it("issues a token that authorizes protected API access", () => {
    const config = getDefaultConfig();
    setAdminPassword(config, "correct horse battery staple");
    const auth = createWebAuthController(config, "/tmp/config.json");
    const loginRes = mockRes();

    auth.login(mockReq({ password: "correct horse battery staple" }), loginRes);
    const token = (loginRes.jsonValue as { token: string }).token;
    const protectedRes = mockRes();
    let nextCalled = false;

    auth.middleware(mockReq({}, { authorization: `Bearer ${token}` }), protectedRes, () => { nextCalled = true; });

    expect(nextCalled).toBe(true);
    expect(protectedRes.statusCodeValue).toBe(200);
  });

  it("allows initial password setup without an existing session", () => {
    const dir = mkdtempSync(join(tmpdir(), "tsmusicbot-auth-test-"));
    try {
      const config = getDefaultConfig();
      const auth = createWebAuthController(config, join(dir, "config.json"));
      const res = mockRes();

      auth.setPassword(mockReq({ password: "new admin password" }), res);

      expect(res.statusCodeValue).toBe(200);
      expect(config.adminPassword).toBe("");
      expect(config.adminPasswordHash).toMatch(/^scrypt:/);
      expect(res.jsonValue).toHaveProperty("token");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

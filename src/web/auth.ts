import { randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { BotConfig } from "../data/config.js";
import { checkAdminPassword, hasAdminPassword, saveConfig, setAdminPassword } from "../data/config.js";

export interface WebAuthController {
  middleware(req: Request, res: Response, next: NextFunction): void;
  status(req: Request, res: Response): void;
  login(req: Request, res: Response): void;
  logout(req: Request, res: Response): void;
  setPassword(req: Request, res: Response): void;
  isAuthenticated(req: Request): boolean;
}

const TOKEN_BYTES = 32;
const AUTH_SCHEME = "Bearer ";
const PUBLIC_AUTH_PATHS = new Set([
  "/session/status",
  "/session/login",
  "/session/logout",
  "/session/password",
]);

function readToken(req: Request): string | null {
  const header = req.get("authorization") ?? "";
  if (header.startsWith(AUTH_SCHEME)) return header.slice(AUTH_SCHEME.length).trim();
  const token = req.get("x-admin-token");
  return token?.trim() || null;
}

export function createWebAuthController(config: BotConfig, configPath: string): WebAuthController {
  const activeTokens = new Set<string>();

  const isAuthenticated = (req: Request): boolean => {
    const token = readToken(req);
    return Boolean(token && activeTokens.has(token));
  };

  const issueToken = (): string => {
    const token = randomBytes(TOKEN_BYTES).toString("base64url");
    activeTokens.add(token);
    return token;
  };

  return {
    isAuthenticated,

    middleware(req, res, next) {
      if (req.baseUrl === "/api/auth" && PUBLIC_AUTH_PATHS.has(req.path)) {
        next();
        return;
      }

      if (!hasAdminPassword(config)) {
        res.status(403).json({ error: "Admin password is not configured", code: "SETUP_REQUIRED" });
        return;
      }

      if (!isAuthenticated(req)) {
        res.status(401).json({ error: "Authentication required", code: "UNAUTHENTICATED" });
        return;
      }

      next();
    },

    status(req, res) {
      res.json({
        authenticated: isAuthenticated(req),
        setupRequired: !hasAdminPassword(config),
      });
    },

    login(req, res) {
      const { password } = req.body as { password?: unknown };
      if (typeof password !== "string" || password.length === 0) {
        res.status(400).json({ error: "password is required" });
        return;
      }
      if (!hasAdminPassword(config)) {
        res.status(403).json({ error: "Admin password is not configured", code: "SETUP_REQUIRED" });
        return;
      }
      if (!checkAdminPassword(config, password)) {
        res.status(401).json({ error: "Invalid admin password", code: "INVALID_PASSWORD" });
        return;
      }
      res.json({ token: issueToken() });
    },

    logout(req, res) {
      const token = readToken(req);
      if (token) activeTokens.delete(token);
      res.json({ success: true });
    },

    setPassword(req, res) {
      if (hasAdminPassword(config) && !isAuthenticated(req)) {
        res.status(401).json({ error: "Authentication required", code: "UNAUTHENTICATED" });
        return;
      }

      const { password } = req.body as { password?: unknown };
      if (typeof password !== "string") {
        res.status(400).json({ error: "password is required" });
        return;
      }

      try {
        setAdminPassword(config, password);
        saveConfig(configPath, config);
        activeTokens.clear();
        res.json({ token: issueToken() });
      } catch (err) {
        res.status(400).json({ error: (err as Error).message });
      }
    },
  };
}

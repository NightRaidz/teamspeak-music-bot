import { describe, expect, it, vi } from "vitest";
import { BotInstance } from "./instance.js";
import { getDefaultConfig } from "../data/config.js";
import type { TS3TextMessage } from "../ts-protocol/client.js";

const logger: any = { child: () => logger, info: () => {}, debug: () => {}, warn: () => {}, error: () => {} };
const provider: any = { platform: "netease", getQuality: () => "standard", setQuality: () => {} };
const database: any = {
  getProfileConfig: () => ({}),
  getCustomAvatarPath: () => null,
};
const avatarStore: any = { read: () => null };

function makeBot(adminGroups: number[], invokerGroups: number[]) {
  const config = { ...getDefaultConfig(), adminGroups };
  const bot = new BotInstance({
    id: "bot-1",
    name: "Bot",
    tsOptions: { host: "127.0.0.1", port: 9987, queryPort: 10011, nickname: "Bot" },
    neteaseProvider: provider,
    qqProvider: provider,
    bilibiliProvider: provider,
    youtubeProvider: provider,
    database,
    config,
    logger,
    avatarStore,
  });
  const sent: string[] = [];
  (bot as any).tsClient = {
    getClientServerGroups: vi.fn().mockResolvedValue(invokerGroups),
    sendTextMessage: vi.fn().mockImplementation(async (message: string) => { sent.push(message); }),
  };
  const executeCommand = vi.spyOn(bot, "executeCommand").mockResolvedValue("ok");
  return { bot: bot as any, sent, executeCommand };
}

const adminMessage: TS3TextMessage = {
  invokerName: "Alice",
  invokerId: "7",
  invokerUid: "uid",
  message: "!stop",
  targetMode: 2,
};

describe("BotInstance adminGroups", () => {
  it("rejects admin commands from users outside configured admin groups", async () => {
    const { bot, sent, executeCommand } = makeBot([10, 20], [30]);

    await bot.handleTextMessage(adminMessage);

    expect(executeCommand).not.toHaveBeenCalled();
    expect(sent).toEqual(["Permission denied: this command requires a TeamSpeak admin group."]);
  });

  it("allows admin commands from users in a configured admin group", async () => {
    const { bot, sent, executeCommand } = makeBot([10, 20], [20, 30]);

    await bot.handleTextMessage(adminMessage);

    expect(executeCommand).toHaveBeenCalledWith(expect.objectContaining({ name: "stop" }), adminMessage);
    expect(sent).toEqual(["ok"]);
  });
});

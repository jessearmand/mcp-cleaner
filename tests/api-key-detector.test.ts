import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { detectApiKeys, maskValue } from "../src/api-key-detector";

const TEST_DIR = join(import.meta.dir, "fixtures", "api-key-test");

beforeAll(async () => {
    await mkdir(TEST_DIR, { recursive: true });
});

afterAll(async () => {
    await rm(TEST_DIR, { recursive: true, force: true });
});

describe("maskValue", () => {
    test("masks long values showing first and last 4 chars", () => {
        expect(maskValue("fc-12345678901234567890123456789012")).toBe(
            "fc-1****9012",
        );
    });

    test("preserves auth scheme prefix", () => {
        expect(
            maskValue("Bearer sk-1234567890123456789012345678901234567890"),
        ).toBe("Bearer sk-1****7890");
    });

    test("masks short values completely", () => {
        expect(maskValue("short")).toBe("****");
    });

    test("handles exactly 8 character values", () => {
        expect(maskValue("12345678")).toBe("****");
    });

    test("handles 9 character values", () => {
        expect(maskValue("123456789")).toBe("1234****6789");
    });
});

describe("detectApiKeys", () => {
    test("detects Firecrawl API key", async () => {
        const filePath = join(TEST_DIR, "firecrawl.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcpServers: {
                    "test-server": {
                        command: "test",
                        env: {
                            FIRECRAWL_API_KEY:
                                "fc-12345678901234567890123456789012",
                        },
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys.length).toBe(1);
        expect(keys[0]?.keyName).toBe("FIRECRAWL_API_KEY");
        expect(keys[0]?.service).toBe("Firecrawl");
    });

    test("detects OpenAI API key", async () => {
        const filePath = join(TEST_DIR, "openai.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcpServers: {
                    "test-server": {
                        command: "test",
                        env: {
                            OPENAI_API_KEY:
                                "sk-1234567890123456789012345678901234567890",
                        },
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys.length).toBe(1);
        expect(keys[0]?.keyName).toBe("OPENAI_API_KEY");
        expect(keys[0]?.service).toBe("OpenAI");
    });

    test("detects Anthropic API key", async () => {
        const filePath = join(TEST_DIR, "anthropic.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcpServers: {
                    "test-server": {
                        command: "test",
                        env: {
                            ANTHROPIC_API_KEY:
                                "sk-ant-api03-1234567890123456789012345678901234567890",
                        },
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys.length).toBe(1);
        expect(keys[0]?.keyName).toBe("ANTHROPIC_API_KEY");
        expect(keys[0]?.service).toBe("Anthropic");
    });

    test("detects API keys in OpenCode environment", async () => {
        const filePath = join(TEST_DIR, "opencode-env.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcp: {
                    "test-server": {
                        type: "local",
                        environment: {
                            OPENAI_API_KEY:
                                "sk-1234567890123456789012345678901234567890",
                        },
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys.length).toBe(1);
        expect(keys[0]?.keyName).toBe("OPENAI_API_KEY");
        expect(keys[0]?.service).toBe("OpenAI");
    });

    test("detects API keys in OpenCode headers", async () => {
        const filePath = join(TEST_DIR, "opencode-headers.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcp: {
                    "test-server": {
                        type: "remote",
                        headers: {
                            Authorization:
                                "Bearer sk-1234567890123456789012345678901234567890",
                            "X-API-Key": "fc-12345678901234567890123456789012",
                        },
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys.length).toBe(2);
        const keyNames = keys.map((k) => k.keyName);
        expect(keyNames).toContain("Authorization");
        expect(keyNames).toContain("X-API-Key");

        const authorizationKey = keys.find(
            (k) => k.keyName === "Authorization",
        );
        expect(authorizationKey?.service).toBe("OpenAI");
    });

    test("detects API keys in OpenCode oauth config", async () => {
        const filePath = join(TEST_DIR, "opencode-oauth.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcp: {
                    "test-server": {
                        type: "remote",
                        oauth: {
                            clientId: "client-123",
                            clientSecret:
                                "sk-ant-123456789012345678901234567890123456",
                        },
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys.length).toBe(1);
        expect(keys[0]?.keyName).toBe("clientSecret");
        expect(keys[0]?.service).toBe("Anthropic");
    });

    test("detects multiple API keys", async () => {
        const filePath = join(TEST_DIR, "multiple.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcpServers: {
                    "test-server": {
                        command: "test",
                        env: {
                            API_KEY: "somevalue123456789012345678901234567890",
                            SECRET_TOKEN:
                                "abcdef123456789012345678901234567890",
                        },
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys.length).toBe(2);
        const keyNames = keys.map((k) => k.keyName);
        expect(keyNames).toContain("API_KEY");
        expect(keyNames).toContain("SECRET_TOKEN");
    });

    test("ignores non-secret env vars", async () => {
        const filePath = join(TEST_DIR, "non-secret.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcpServers: {
                    "test-server": {
                        command: "test",
                        env: {
                            NODE_ENV: "production",
                            PATH: "/usr/bin",
                            DEBUG: "true",
                        },
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys.length).toBe(0);
    });

    test("returns empty array when no env vars", async () => {
        const filePath = join(TEST_DIR, "no-env.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcpServers: {
                    "test-server": {
                        command: "test",
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys.length).toBe(0);
    });

    test("masks values in output", async () => {
        const filePath = join(TEST_DIR, "masked.json");
        await writeFile(
            filePath,
            JSON.stringify({
                mcpServers: {
                    "test-server": {
                        command: "test",
                        env: {
                            API_KEY: "fc-12345678901234567890123456789012",
                        },
                    },
                },
            }),
        );

        const keys = await detectApiKeys(filePath, "test-server");

        expect(keys[0]?.maskedValue).toBe("fc-1****9012");
        expect(keys[0]?.maskedValue).not.toContain(
            "12345678901234567890123456789012",
        );
    });
});

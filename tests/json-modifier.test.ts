import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { getConfigDiff, processConfigFile } from "../src/json-modifier";
import type { CliOptions } from "../src/types";

const TEST_DIR = join(import.meta.dir, "fixtures", "modifier-test");

const defaultOptions: CliOptions = {
    serverName: "mcp-server-firecrawl",
    directory: TEST_DIR,
    dryRun: false,
    verbose: false,
    detectKeys: true,
};

beforeEach(async () => {
    await mkdir(TEST_DIR, { recursive: true });
});

afterAll(async () => {
    await rm(TEST_DIR, { recursive: true, force: true });
});

describe("processConfigFile", () => {
    test("removes server from config", async () => {
        const filePath = join(TEST_DIR, "remove-test.json");
        await writeFile(
            filePath,
            JSON.stringify(
                {
                    mcpServers: {
                        "mcp-server-firecrawl": {
                            command: "npx",
                            args: ["-y", "firecrawl-mcp"],
                        },
                        "other-server": {
                            command: "other",
                        },
                    },
                },
                null,
                2,
            ),
        );

        const result = await processConfigFile(
            filePath,
            "mcp-server-firecrawl",
            defaultOptions,
        );

        expect(result.success).toBe(true);
        expect(result.serverRemoved).toBe(true);

        // Verify file was modified
        const file = Bun.file(filePath);
        const config = await file.json();
        expect(config.mcpServers["mcp-server-firecrawl"]).toBeUndefined();
        expect(config.mcpServers["other-server"]).toBeDefined();
    });

    test("removes server from OpenCode mcp config", async () => {
        const filePath = join(TEST_DIR, "opencode-remove-test.json");
        await writeFile(
            filePath,
            JSON.stringify(
                {
                    mcp: {
                        "mcp-server-firecrawl": {
                            type: "remote",
                            url: "https://example.com/mcp",
                            headers: {
                                Authorization:
                                    "Bearer sk-1234567890123456789012345678901234567890",
                            },
                        },
                        "other-server": {
                            type: "local",
                            command: ["bun", "x", "my-mcp-command"],
                        },
                    },
                },
                null,
                2,
            ),
        );

        const result = await processConfigFile(
            filePath,
            "mcp-server-firecrawl",
            defaultOptions,
        );

        expect(result.success).toBe(true);
        expect(result.serverRemoved).toBe(true);

        const file = Bun.file(filePath);
        const config = await file.json();
        expect(config.mcp["mcp-server-firecrawl"]).toBeUndefined();
        expect(config.mcp["other-server"]).toBeDefined();
    });

    test("dry run does not modify file", async () => {
        const filePath = join(TEST_DIR, "dry-run-test.json");
        const originalContent = JSON.stringify(
            {
                mcpServers: {
                    "mcp-server-firecrawl": {
                        command: "npx",
                    },
                },
            },
            null,
            2,
        );
        await writeFile(filePath, originalContent);

        const result = await processConfigFile(
            filePath,
            "mcp-server-firecrawl",
            {
                ...defaultOptions,
                dryRun: true,
            },
        );

        expect(result.success).toBe(true);

        // Verify file was NOT modified
        const file = Bun.file(filePath);
        const config = await file.json();
        expect(config.mcpServers["mcp-server-firecrawl"]).toBeDefined();
    });

    test("returns error when server not found", async () => {
        const filePath = join(TEST_DIR, "not-found-test.json");
        await writeFile(
            filePath,
            JSON.stringify(
                {
                    mcpServers: {
                        "other-server": {
                            command: "other",
                        },
                    },
                },
                null,
                2,
            ),
        );

        const result = await processConfigFile(
            filePath,
            "mcp-server-firecrawl",
            defaultOptions,
        );

        expect(result.success).toBe(false);
        expect(result.error).toContain("not found");
    });

    test("detects API keys when enabled", async () => {
        const filePath = join(TEST_DIR, "api-key-test.json");
        await writeFile(
            filePath,
            JSON.stringify(
                {
                    mcpServers: {
                        "mcp-server-firecrawl": {
                            command: "npx",
                            env: {
                                FIRECRAWL_API_KEY:
                                    "fc-12345678901234567890123456789012",
                            },
                        },
                    },
                },
                null,
                2,
            ),
        );

        const result = await processConfigFile(
            filePath,
            "mcp-server-firecrawl",
            defaultOptions,
        );

        expect(result.apiKeysFound.length).toBe(1);
        expect(result.apiKeysFound[0]?.keyName).toBe("FIRECRAWL_API_KEY");
    });

    test("skips API key detection when disabled", async () => {
        const filePath = join(TEST_DIR, "no-detect-test.json");
        await writeFile(
            filePath,
            JSON.stringify(
                {
                    mcpServers: {
                        "mcp-server-firecrawl": {
                            command: "npx",
                            env: {
                                FIRECRAWL_API_KEY:
                                    "fc-12345678901234567890123456789012",
                            },
                        },
                    },
                },
                null,
                2,
            ),
        );

        const result = await processConfigFile(
            filePath,
            "mcp-server-firecrawl",
            {
                ...defaultOptions,
                detectKeys: false,
            },
        );

        expect(result.apiKeysFound.length).toBe(0);
    });
});

describe("getConfigDiff", () => {
    test("returns server config as JSON", async () => {
        const filePath = join(TEST_DIR, "diff-test.json");
        await writeFile(
            filePath,
            JSON.stringify(
                {
                    mcpServers: {
                        "mcp-server-firecrawl": {
                            command: "npx",
                            args: ["-y", "firecrawl-mcp"],
                        },
                    },
                },
                null,
                2,
            ),
        );

        const diff = await getConfigDiff(filePath, "mcp-server-firecrawl");

        expect(diff).not.toBeNull();
        expect(diff).toContain("npx");
        expect(diff).toContain("firecrawl-mcp");
    });

    test("returns OpenCode mcp config as JSON", async () => {
        const filePath = join(TEST_DIR, "diff-opencode-test.json");
        await writeFile(
            filePath,
            JSON.stringify(
                {
                    mcp: {
                        "mcp-server-firecrawl": {
                            type: "remote",
                            url: "https://example.com/mcp",
                            enabled: true,
                        },
                    },
                },
                null,
                2,
            ),
        );

        const diff = await getConfigDiff(filePath, "mcp-server-firecrawl");

        expect(diff).not.toBeNull();
        expect(diff).toContain("remote");
        expect(diff).toContain("https://example.com/mcp");
    });

    test("returns null for nonexistent server", async () => {
        const filePath = join(TEST_DIR, "diff-null-test.json");
        await writeFile(
            filePath,
            JSON.stringify(
                {
                    mcpServers: {
                        "other-server": {
                            command: "other",
                        },
                    },
                },
                null,
                2,
            ),
        );

        const diff = await getConfigDiff(filePath, "mcp-server-firecrawl");
        expect(diff).toBeNull();
    });
});

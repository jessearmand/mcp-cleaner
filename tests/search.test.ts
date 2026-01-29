import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { searchForServer, verifyServerInConfig } from "../src/search";

const TEST_DIR = join(import.meta.dir, "fixtures", "search-test");

beforeAll(async () => {
    await mkdir(TEST_DIR, { recursive: true });

    // Create test files
    await writeFile(
        join(TEST_DIR, "valid-config.json"),
        JSON.stringify(
            {
                mcpServers: {
                    "mcp-server-firecrawl": {
                        command: "npx",
                        args: ["-y", "firecrawl-mcp"],
                        env: {
                            FIRECRAWL_API_KEY: "fc-abc123",
                        },
                    },
                },
            },
            null,
            2,
        ),
    );

    await writeFile(
        join(TEST_DIR, "multiple-servers.json"),
        JSON.stringify(
            {
                mcpServers: {
                    "mcp-server-firecrawl": {
                        command: "npx",
                        args: ["-y", "firecrawl-mcp"],
                    },
                    "brave-search": {
                        command: "brave-search-mcp",
                    },
                },
            },
            null,
            2,
        ),
    );

    await writeFile(
        join(TEST_DIR, "text-only.json"),
        JSON.stringify(
            {
                description:
                    "This mentions mcp-server-firecrawl but not in mcpServers",
                other: "data",
            },
            null,
            2,
        ),
    );

    await writeFile(
        join(TEST_DIR, "opencode-config.json"),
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

    await writeFile(
        join(TEST_DIR, "not-json.txt"),
        "This file contains mcp-server-firecrawl but is not JSON",
    );
});

afterAll(async () => {
    await rm(TEST_DIR, { recursive: true, force: true });
});

describe("searchForServer", () => {
    test("finds files containing server name", async () => {
        const results = await searchForServer("mcp-server-firecrawl", TEST_DIR);

        expect(results.length).toBeGreaterThan(0);

        const paths = results.map((r) => r.filePath);
        expect(paths.some((p) => p.endsWith("valid-config.json"))).toBe(true);
        expect(paths.some((p) => p.endsWith("multiple-servers.json"))).toBe(
            true,
        );
        expect(paths.some((p) => p.endsWith("opencode-config.json"))).toBe(
            true,
        );
    });

    test("only searches JSON files", async () => {
        const results = await searchForServer("mcp-server-firecrawl", TEST_DIR);

        const paths = results.map((r) => r.filePath);
        expect(paths.every((p) => p.endsWith(".json"))).toBe(true);
    });

    test("returns empty array when no matches", async () => {
        const results = await searchForServer("nonexistent-server", TEST_DIR);
        expect(results).toEqual([]);
    });
});

describe("verifyServerInConfig", () => {
    test("returns true for valid mcpServers config", async () => {
        const isValid = await verifyServerInConfig(
            join(TEST_DIR, "valid-config.json"),
            "mcp-server-firecrawl",
        );
        expect(isValid).toBe(true);
    });

    test("returns true for OpenCode mcp config", async () => {
        const isValid = await verifyServerInConfig(
            join(TEST_DIR, "opencode-config.json"),
            "mcp-server-firecrawl",
        );
        expect(isValid).toBe(true);
    });

    test("returns false when text matches but not in mcpServers", async () => {
        const isValid = await verifyServerInConfig(
            join(TEST_DIR, "text-only.json"),
            "mcp-server-firecrawl",
        );
        expect(isValid).toBe(false);
    });

    test("returns false for nonexistent server", async () => {
        const isValid = await verifyServerInConfig(
            join(TEST_DIR, "valid-config.json"),
            "nonexistent-server",
        );
        expect(isValid).toBe(false);
    });
});

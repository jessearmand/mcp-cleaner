import { $ } from "bun";
import type { SearchResult } from "./types";

/**
 * Ripgrep JSON output match structure
 */
interface RgMatch {
    type: "match" | "begin" | "end" | "summary";
    data?: {
        path: { text: string };
        line_number: number;
        lines?: { text: string };
    };
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
}

function hasServerEntry(config: unknown, serverName: string): boolean {
    if (!isRecord(config)) {
        return false;
    }

    const mcpServers = config.mcpServers;
    if (isRecord(mcpServers) && Object.hasOwn(mcpServers, serverName)) {
        return true;
    }

    const mcp = config.mcp;
    if (isRecord(mcp) && Object.hasOwn(mcp, serverName)) {
        return true;
    }

    return false;
}

/**
 * Check if ripgrep is available
 */
export async function checkRipgrepAvailable(): Promise<boolean> {
    const rg = Bun.which("rg");
    return rg !== null;
}

/**
 * Search for files containing the server name using ripgrep
 */
export async function searchForServer(
    serverName: string,
    directory: string,
): Promise<SearchResult[]> {
    // Use ripgrep with JSON output for structured parsing
    const rgResult =
        await $`rg --json -n ${serverName} --glob "*.json" ${directory}`
            .nothrow()
            .text();

    const results: SearchResult[] = [];
    const seenFiles = new Set<string>();

    for (const line of rgResult.split("\n")) {
        if (!line.trim()) continue;

        try {
            const parsed: RgMatch = JSON.parse(line);
            if (parsed.type === "match" && parsed.data) {
                const filePath = parsed.data.path.text;
                // Deduplicate by file path
                if (!seenFiles.has(filePath)) {
                    seenFiles.add(filePath);
                    results.push({
                        filePath,
                        lineNumber: parsed.data.line_number,
                        lineText: parsed.data.lines?.text?.trim(),
                    });
                }
            }
        } catch {
            // Skip malformed JSON lines
        }
    }

    return results;
}

/**
 * Verify if a file actually contains the server in mcpServers section
 */
export async function verifyServerInConfig(
    filePath: string,
    serverName: string,
): Promise<boolean> {
    const jq = Bun.which("jq");
    if (!jq) {
        // Fallback to TypeScript parsing
        try {
            const file = Bun.file(filePath);
            const config = await file.json();
            return hasServerEntry(config, serverName);
        } catch {
            return false;
        }
    }

    // Use jq to check if server exists (quiet() suppresses stdout)
    const jqFilter =
        "((.mcpServers // {}) | has($name)) or ((.mcp // {}) | has($name))";
    const result =
        await $`jq -e --arg name ${serverName} ${jqFilter} ${filePath}`
            .quiet()
            .nothrow();
    return result.exitCode === 0;
}

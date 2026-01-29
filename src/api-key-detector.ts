import { $ } from "bun";
import type { ApiKeyMatch } from "./types";

/**
 * Service-specific API key patterns
 */
const SERVICE_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
    { name: "OpenAI", pattern: /^sk-[a-zA-Z0-9]{32,}$/ },
    { name: "Anthropic", pattern: /^sk-ant-[a-zA-Z0-9_-]{32,}$/ },
    { name: "Firecrawl", pattern: /^fc-[a-f0-9]{32}$/ },
    { name: "Perplexity", pattern: /^pplx-[a-f0-9]{40,}$/ },
    { name: "Brave", pattern: /^BSA[a-zA-Z0-9_-]{20,}$/ },
    { name: "GitHub", pattern: /^gh[ps]_[a-zA-Z0-9]{36}$/ },
    { name: "AWS", pattern: /^AKIA[0-9A-Z]{16}$/ },
    { name: "Stripe", pattern: /^sk_(live|test)_[a-zA-Z0-9]{24,}$/ },
];

/**
 * Generic secret patterns for unknown services
 */
const GENERIC_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
    { name: "Base64 Secret", pattern: /^[A-Za-z0-9+/]{40,}={0,2}$/ },
    { name: "Hex Secret", pattern: /^[a-f0-9]{32,}$/ },
];

/**
 * Environment variable names that typically contain secrets
 */
const SECRET_KEY_PATTERNS = /api|key|secret|token|password|credential/i;

/**
 * Mask a secret value for display
 */
export function maskValue(value: string): string {
    if (value.length <= 8) {
        return "****";
    }
    const prefix = value.slice(0, 4);
    const suffix = value.slice(-4);
    return `${prefix}****${suffix}`;
}

/**
 * Identify the service based on key pattern
 */
function identifyService(value: string): string {
    // Check service-specific patterns first
    for (const { name, pattern } of SERVICE_PATTERNS) {
        if (pattern.test(value)) {
            return name;
        }
    }

    // Check generic patterns
    for (const { name, pattern } of GENERIC_PATTERNS) {
        if (pattern.test(value)) {
            return name;
        }
    }

    return "Unknown";
}

/**
 * Detect API keys in a server's environment variables using jq
 */
export async function detectApiKeysWithJq(
    filePath: string,
    serverName: string,
): Promise<ApiKeyMatch[]> {
    const matches: ApiKeyMatch[] = [];

    // Extract env vars as key=value pairs using jq
    const result =
        await $`jq -r '.mcpServers["${serverName}"].env // {} | to_entries[] | "\(.key)=\(.value)"' ${filePath}`
            .nothrow()
            .text();

    if (!result.trim()) {
        return matches;
    }

    for (const line of result.split("\n")) {
        if (!line.trim()) continue;

        const eqIndex = line.indexOf("=");
        if (eqIndex === -1) continue;

        const key = line.slice(0, eqIndex);
        const value = line.slice(eqIndex + 1);

        // Check if key name suggests a secret
        if (SECRET_KEY_PATTERNS.test(key)) {
            const service = identifyService(value);
            matches.push({
                keyName: key,
                maskedValue: maskValue(value),
                service,
            });
        }
    }

    return matches;
}

/**
 * Detect API keys using TypeScript fallback (when jq unavailable)
 */
export async function detectApiKeysFallback(
    filePath: string,
    serverName: string,
): Promise<ApiKeyMatch[]> {
    const matches: ApiKeyMatch[] = [];

    try {
        const file = Bun.file(filePath);
        const config = await file.json();
        const env = config?.mcpServers?.[serverName]?.env;

        if (!env || typeof env !== "object") {
            return matches;
        }

        for (const [key, value] of Object.entries(env)) {
            if (typeof value !== "string") continue;

            if (SECRET_KEY_PATTERNS.test(key)) {
                const service = identifyService(value);
                matches.push({
                    keyName: key,
                    maskedValue: maskValue(value),
                    service,
                });
            }
        }
    } catch {
        // Failed to parse file
    }

    return matches;
}

/**
 * Detect API keys - uses jq if available, falls back to TypeScript
 */
export async function detectApiKeys(
    filePath: string,
    serverName: string,
): Promise<ApiKeyMatch[]> {
    const jq = Bun.which("jq");
    if (jq) {
        return detectApiKeysWithJq(filePath, serverName);
    }
    return detectApiKeysFallback(filePath, serverName);
}

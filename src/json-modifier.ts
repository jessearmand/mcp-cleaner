import { $ } from "bun";
import { detectApiKeys } from "./api-key-detector";
import type { CliOptions, ModificationResult } from "./types";

/**
 * Remove a server from the config file using jq
 */
async function removeServerWithJq(
    filePath: string,
    serverName: string,
    dryRun: boolean,
): Promise<{ success: boolean; error?: string }> {
    // Check if server exists (use quiet() to suppress stdout)
    const checkResult =
        await $`jq -e '.mcpServers["${serverName}"]' ${filePath}`
            .quiet()
            .nothrow();
    if (checkResult.exitCode !== 0) {
        return { success: false, error: "Server not found in config" };
    }

    // Build jq filter to remove the server
    const jqFilter = `del(.mcpServers["${serverName}"])`;
    const modifyResult = await $`jq ${jqFilter} ${filePath}`.nothrow().text();

    if (!modifyResult.trim()) {
        return { success: false, error: "Failed to modify JSON" };
    }

    if (!dryRun) {
        await Bun.write(filePath, modifyResult);
    }

    return { success: true };
}

/**
 * Remove a server from the config file using TypeScript (fallback)
 */
async function removeServerFallback(
    filePath: string,
    serverName: string,
    dryRun: boolean,
): Promise<{ success: boolean; error?: string }> {
    try {
        const file = Bun.file(filePath);
        const config = await file.json();

        if (!config?.mcpServers?.[serverName]) {
            return { success: false, error: "Server not found in config" };
        }

        delete config.mcpServers[serverName];

        if (!dryRun) {
            await Bun.write(filePath, `${JSON.stringify(config, null, 2)}\n`);
        }

        return { success: true };
    } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        return { success: false, error: message };
    }
}

/**
 * Process a single config file
 */
export async function processConfigFile(
    filePath: string,
    serverName: string,
    options: CliOptions,
): Promise<ModificationResult> {
    const result: ModificationResult = {
        filePath,
        success: false,
        serverRemoved: false,
        apiKeysFound: [],
    };

    // Detect API keys before removal if enabled
    if (options.detectKeys) {
        result.apiKeysFound = await detectApiKeys(filePath, serverName);
    }

    // Remove the server
    const jq = Bun.which("jq");
    const removeResult = jq
        ? await removeServerWithJq(filePath, serverName, options.dryRun)
        : await removeServerFallback(filePath, serverName, options.dryRun);

    result.success = removeResult.success;
    result.serverRemoved = removeResult.success;
    result.error = removeResult.error;

    return result;
}

/**
 * Get the diff of changes that would be made (for verbose mode)
 */
export async function getConfigDiff(
    filePath: string,
    serverName: string,
): Promise<string | null> {
    const jq = Bun.which("jq");
    if (!jq) {
        return null;
    }

    // Get the server config that will be removed
    const serverConfig = await $`jq '.mcpServers["${serverName}"]' ${filePath}`
        .nothrow()
        .text();

    if (!serverConfig.trim() || serverConfig.trim() === "null") {
        return null;
    }

    return serverConfig.trim();
}

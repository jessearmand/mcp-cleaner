#!/usr/bin/env bun
import { access } from "node:fs/promises";
import { parseArgs } from "node:util";
import { getConfigDiff, processConfigFile } from "./json-modifier";
import * as reporter from "./reporter";
import {
    checkRipgrepAvailable,
    searchForServer,
    verifyServerInConfig,
} from "./search";
import type { CliOptions, ProcessingSummary } from "./types";

const USAGE = `
${reporter.header("mcp-cleaner")} - Clean MCP server configurations from JSON files

${reporter.header("Usage:")}
  mcp-cleaner <server-name> <directory> [options]

${reporter.header("Arguments:")}
  server-name    Name of the MCP server to remove (e.g., "mcp-server-firecrawl")
  directory      Directory to search for JSON files

${reporter.header("Options:")}
  -d, --dry-run       Show what would be changed without modifying files
  -v, --verbose       Show detailed output including config diffs
  -k, --detect-keys   Detect and report API keys (default: true)
  --no-detect-keys    Skip API key detection
  -h, --help          Show this help message

${reporter.header("Examples:")}
  mcp-cleaner mcp-server-firecrawl ~/.config
  mcp-cleaner brave-search /path/to/configs --dry-run
  mcp-cleaner test-server ./configs -v --no-detect-keys
`;

/**
 * Parse command line arguments
 */
function parseCliArgs(): CliOptions | null {
    try {
        const { values, positionals } = parseArgs({
            args: Bun.argv.slice(2),
            options: {
                "dry-run": { type: "boolean", short: "d", default: false },
                verbose: { type: "boolean", short: "v", default: false },
                "detect-keys": { type: "boolean", short: "k", default: true },
                help: { type: "boolean", short: "h", default: false },
            },
            allowPositionals: true,
        });

        if (values.help) {
            console.log(USAGE);
            process.exit(0);
        }

        if (positionals.length < 2) {
            console.error(reporter.error("Missing required arguments"));
            console.log(USAGE);
            process.exit(1);
        }

        const [serverName, directory] = positionals;
        return {
            serverName: serverName as string,
            directory: directory as string,
            dryRun: values["dry-run"] ?? false,
            verbose: values.verbose ?? false,
            detectKeys: values["detect-keys"] ?? true,
        };
    } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        console.error(reporter.error(`Failed to parse arguments: ${message}`));
        process.exit(1);
    }
}

/**
 * Validate that the directory exists
 */
async function validateDirectory(directory: string): Promise<boolean> {
    try {
        await access(directory);
        return true;
    } catch {
        return false;
    }
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
    const options = parseCliArgs();
    if (!options) {
        process.exit(1);
    }

    // Check for required tools
    if (!(await checkRipgrepAvailable())) {
        reporter.reportMissingTool("rg (ripgrep)", "brew install ripgrep");
        process.exit(1);
    }

    // Validate directory
    if (!(await validateDirectory(options.directory))) {
        console.error(
            reporter.error(`Directory not found: ${options.directory}`),
        );
        process.exit(1);
    }

    // Report dry-run mode
    if (options.dryRun) {
        reporter.reportDryRunMode();
    }

    console.log(
        reporter.info(
            `Searching for "${options.serverName}" in ${options.directory}...\n`,
        ),
    );

    // Search for files
    const searchResults = await searchForServer(
        options.serverName,
        options.directory,
    );

    if (searchResults.length === 0) {
        reporter.reportNoFilesFound(options.serverName, options.directory);
        process.exit(0);
    }

    // Process each file
    const summary: ProcessingSummary = {
        filesSearched: searchResults.length,
        filesModified: 0,
        filesFailed: 0,
        totalApiKeysFound: 0,
        results: [],
    };

    for (const searchResult of searchResults) {
        // Verify the server is actually in mcpServers
        const isValidConfig = await verifyServerInConfig(
            searchResult.filePath,
            options.serverName,
        );

        if (!isValidConfig) {
            if (options.verbose) {
                console.log(
                    reporter.info(
                        `${searchResult.filePath} - contains text but not in mcpServers`,
                    ),
                );
            }
            continue;
        }

        // Show config diff in verbose mode
        if (options.verbose) {
            const diff = await getConfigDiff(
                searchResult.filePath,
                options.serverName,
            );
            if (diff) {
                reporter.reportConfigDiff(searchResult.filePath, diff);
            }
        }

        // Process the file
        const result = await processConfigFile(
            searchResult.filePath,
            options.serverName,
            options,
        );

        summary.results.push(result);

        if (result.success) {
            summary.filesModified++;
        } else {
            summary.filesFailed++;
        }

        summary.totalApiKeysFound += result.apiKeysFound.length;

        reporter.reportFileResult(result, options.verbose, options.dryRun);
    }

    reporter.reportSummary(summary, options.dryRun);
}

main().catch((err) => {
    console.error(reporter.error(`Fatal error: ${err.message}`));
    process.exit(1);
});

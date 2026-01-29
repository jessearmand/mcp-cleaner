import type {
    ApiKeyMatch,
    ModificationResult,
    ProcessingSummary,
} from "./types";

// ANSI color codes
const colors = {
    reset: "\x1b[0m",
    bold: "\x1b[1m",
    dim: "\x1b[2m",
    red: "\x1b[31m",
    green: "\x1b[32m",
    yellow: "\x1b[33m",
    blue: "\x1b[34m",
    cyan: "\x1b[36m",
};

/**
 * Format a success message
 */
export function success(message: string): string {
    return `${colors.green}✓${colors.reset} ${message}`;
}

/**
 * Format an error message
 */
export function error(message: string): string {
    return `${colors.red}✗${colors.reset} ${message}`;
}

/**
 * Format a warning message
 */
export function warning(message: string): string {
    return `${colors.yellow}!${colors.reset} ${message}`;
}

/**
 * Format an info message
 */
export function info(message: string): string {
    return `${colors.blue}ℹ${colors.reset} ${message}`;
}

/**
 * Format a header
 */
export function header(message: string): string {
    return `${colors.bold}${colors.cyan}${message}${colors.reset}`;
}

/**
 * Format detected API keys
 */
export function formatApiKeys(keys: ApiKeyMatch[]): string[] {
    return keys.map(
        (key) =>
            `  ${colors.yellow}⚠${colors.reset} ${key.keyName}: ${colors.dim}${key.maskedValue}${colors.reset} (${key.service})`,
    );
}

/**
 * Report a file modification result
 */
export function reportFileResult(
    result: ModificationResult,
    _verbose: boolean,
    dryRun: boolean,
): void {
    const prefix = dryRun ? `${colors.dim}[dry-run]${colors.reset} ` : "";

    if (result.success) {
        console.log(
            success(`${prefix}${result.filePath} - server config removed`),
        );

        if (result.apiKeysFound.length > 0) {
            console.log(
                warning(
                    `  Found ${result.apiKeysFound.length} potential API key(s):`,
                ),
            );
            for (const line of formatApiKeys(result.apiKeysFound)) {
                console.log(line);
            }
        }
    } else {
        console.log(error(`${prefix}${result.filePath} - ${result.error}`));
    }
}

/**
 * Report the processing summary
 */
export function reportSummary(
    summary: ProcessingSummary,
    dryRun: boolean,
): void {
    console.log("");
    console.log(header("Summary"));
    console.log("─".repeat(40));

    const action = dryRun ? "Would modify" : "Modified";
    console.log(`  Files searched: ${summary.filesSearched}`);
    console.log(
        `  ${action}: ${colors.green}${summary.filesModified}${colors.reset}`,
    );

    if (summary.filesFailed > 0) {
        console.log(
            `  Failed: ${colors.red}${summary.filesFailed}${colors.reset}`,
        );
    }

    if (summary.totalApiKeysFound > 0) {
        console.log(
            `  API keys detected: ${colors.yellow}${summary.totalApiKeysFound}${colors.reset}`,
        );
    }
}

/**
 * Report when no files were found
 */
export function reportNoFilesFound(
    serverName: string,
    directory: string,
): void {
    console.log(
        info(`No JSON files containing "${serverName}" found in ${directory}`),
    );
}

/**
 * Report verbose config diff
 */
export function reportConfigDiff(filePath: string, configJson: string): void {
    console.log(
        `\n${colors.dim}Config being removed from ${filePath}:${colors.reset}`,
    );
    console.log(colors.red + configJson + colors.reset);
}

/**
 * Report tool availability
 */
export function reportMissingTool(tool: string, installHint: string): void {
    console.log(error(`Required tool '${tool}' not found`));
    console.log(info(`Install with: ${installHint}`));
}

/**
 * Report dry run mode
 */
export function reportDryRunMode(): void {
    console.log(
        warning("Running in dry-run mode - no files will be modified\n"),
    );
}

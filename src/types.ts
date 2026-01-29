/**
 * MCP server configuration structure
 */
export interface McpServerConfig {
    command: string;
    args?: string[];
    env?: Record<string, string>;
}

/**
 * Root configuration file structure containing MCP servers
 */
export interface McpConfigFile {
    mcpServers?: Record<string, McpServerConfig>;
    [key: string]: unknown;
}

/**
 * CLI options parsed from command line arguments
 */
export interface CliOptions {
    serverName: string;
    directory: string;
    dryRun: boolean;
    verbose: boolean;
    detectKeys: boolean;
}

/**
 * Result from ripgrep file search
 */
export interface SearchResult {
    filePath: string;
    lineNumber: number;
    lineText?: string;
}

/**
 * Detected API key match
 */
export interface ApiKeyMatch {
    keyName: string;
    maskedValue: string;
    service: string;
}

/**
 * Result of a file modification operation
 */
export interface ModificationResult {
    filePath: string;
    success: boolean;
    serverRemoved: boolean;
    apiKeysFound: ApiKeyMatch[];
    error?: string;
}

/**
 * Overall processing summary
 */
export interface ProcessingSummary {
    filesSearched: number;
    filesModified: number;
    filesFailed: number;
    totalApiKeysFound: number;
    results: ModificationResult[];
}

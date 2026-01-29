# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

mcp-cleaner is a Bun CLI tool that removes MCP (Model Context Protocol) server configurations from JSON files. It searches directories for JSON files containing a specified server name, detects API keys in the configuration, and removes the server entry from the `mcpServers` object.

## Installation

```bash
# Link globally (run from project directory)
bun link

# Unlink when no longer needed
bun unlink
```

## Usage

```bash
# Basic usage - remove a server config
mcp-cleaner <server-name> <directory>

# Dry run - show what would be changed without modifying files
mcp-cleaner mcp-server-firecrawl ~/.config --dry-run

# Verbose - show config being removed
mcp-cleaner mcp-server-firecrawl ~/.config -v

# Skip API key detection
mcp-cleaner test-server ./configs --no-detect-keys

# Combine options
mcp-cleaner mcp-server-firecrawl ~/.config --dry-run -v
```

### Options

| Option | Short | Description |
|--------|-------|-------------|
| `--dry-run` | `-d` | Show changes without modifying files |
| `--verbose` | `-v` | Show detailed output including config diffs |
| `--detect-keys` | `-k` | Detect and report API keys (default: true) |
| `--no-detect-keys` | | Skip API key detection |
| `--help` | `-h` | Show help message |

## Development Commands

```bash
# Run directly without linking
bun run src/index.ts <server-name> <directory> [options]

# Run tests
bun test

# Run a single test file
bun test tests/search.test.ts

# Lint
bun run lint

# Format
bun run format
```

## Architecture

The codebase follows a modular design with clear separation of concerns:

- **index.ts** - CLI entry point, argument parsing, and orchestration
- **search.ts** - File discovery using ripgrep, with jq/TypeScript fallback for verification
- **json-modifier.ts** - Config file modification with jq/TypeScript fallback
- **api-key-detector.ts** - Detects and masks API keys in server env vars
- **reporter.ts** - ANSI-colored terminal output formatting
- **types.ts** - TypeScript interfaces

### External Tool Dependencies

The tool uses a dual-strategy pattern for JSON operations:
1. **Primary**: `rg` (ripgrep) for search, `jq` for JSON manipulation
2. **Fallback**: Native TypeScript/Bun APIs when tools are unavailable

Ripgrep is required; jq is optional (TypeScript fallback is used if missing).

### MCP Config Structure

The tool expects JSON files with this structure:
```json
{
  "mcpServers": {
    "server-name": {
      "command": "...",
      "args": ["..."],
      "env": { "API_KEY": "..." }
    }
  }
}
```

## Code Style

- Uses Biome for linting and formatting
- 4-space indentation
- Double quotes for strings
- Strict TypeScript with `noUncheckedIndexedAccess` enabled

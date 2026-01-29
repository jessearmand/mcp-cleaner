# mcp-cleaner

Clean MCP (Model Context Protocol) server configurations out of JSON files.

mcp-cleaner searches a directory for JSON files that reference a specific MCP server name, verifies the server exists under `mcpServers` or OpenCode's `mcp` config, optionally detects API keys in that server settings, and removes the server entry. It supports dry-run and verbose output so you can see what will change before writing files.

## Features

- Searches all `*.json` files under a directory using ripgrep
- Verifies the server exists in `mcpServers` or OpenCode's `mcp` config before modifying files
- Removes the server entry with `jq` (fallback to Bun JSON parsing if `jq` is unavailable)
- Optional API key detection with masked output
- Dry-run mode for safe previews
- Verbose mode to show the exact config being removed

## Requirements

- Bun
- ripgrep (`rg`) is required
- jq is optional (used for faster JSON inspection and modifications)

## Install

From the project directory:

```bash
bun link
```

To remove the global link later:

```bash
bun unlink
```

## Usage

```bash
mcp-cleaner <server-name> <directory> [options]
```

Example:

```bash
mcp-cleaner mcp-server-firecrawl ~/.config
```

## Options

| Option | Short | Description |
| --- | --- | --- |
| `--dry-run` | `-d` | Show what would change without modifying files |
| `--verbose` | `-v` | Show detailed output including the config being removed |
| `--detect-keys` | `-k` | Detect and report API keys (default: true) |
| `--no-detect-keys` |  | Skip API key detection |
| `--help` | `-h` | Show help message |

More examples:

```bash
# Dry run
mcp-cleaner mcp-server-firecrawl ~/.config --dry-run

# Verbose output
mcp-cleaner brave-search /path/to/configs -v

# Skip API key detection
mcp-cleaner test-server ./configs --no-detect-keys
```

## MCP config format

The tool supports two common formats.

Generic MCP config:

```json
{
  "mcpServers": {
    "server-name": {
      "command": "...",
      "args": ["..."],
      "env": {
        "API_KEY": "..."
      }
    }
  }
}
```

OpenCode config:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "server-name": {
      "type": "remote",
      "url": "https://example.com/mcp",
      "headers": {
        "Authorization": "Bearer ..."
      }
    }
  }
}
```

## How it works

1. Uses ripgrep to find JSON files containing the server name.
2. Verifies the server exists under `mcpServers` or `mcp` in each candidate file.
3. Optionally inspects `env`, `environment`, `headers`, and `oauth` for potential API keys and reports masked values.
4. Removes the server entry using `jq` when available, otherwise falls back to Bun JSON parsing.
5. Prints a per-file result and a summary (with dry-run support).

## Development

Run locally without linking:

```bash
bun run src/index.ts <server-name> <directory> [options]
```

Tests, linting, and formatting:

```bash
bun test
bun run lint
bun run format
```

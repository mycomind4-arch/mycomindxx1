# MycoMind plugins

MycoMind's first plugin adapter supports local **MCP servers over stdio**.

## Add a plugin

Open **Plugins** in MycoMind and enter:

- A display name
- The executable command (for example, `npx` or an absolute path)
- Command arguments, one per line
- Names of environment variables the server needs, comma-separated

Environment variable names are stored; secret values are not. The values must already be present in the environment of the MycoMind API process. Restart the API after changing its environment.

Choose **Connect & discover tools** to start the server, perform the MCP handshake, and list its tools. Only successfully connected servers are enabled for agent runs; disconnecting disables the server. A connected server's tools are available to direct test calls in the Plugins page and are included in new Codex agent runs. The agent is instructed to use integrations when asked to open or use them, prefer read-only discovery, and request confirmation before destructive or externally visible actions.

## Security

Adding and connecting an MCP server runs the configured local executable with the selected environment variables. Only connect servers you trust. Do not put secret values in command arguments. Keep tokens in the API process environment and list only the required variable names. Plugin tool results are treated as untrusted content by the agent.

## Current limits

- The implemented transport is local stdio. Remote Streamable HTTP/SSE transport and built-in OAuth setup are not implemented yet.
- GitHub, Google Drive and other services are not pre-connected automatically. Add an MCP server for the service and provide its required authentication through environment variables or its own supported login flow.
- The Codex MCP configuration is wired, but a live model run using a connected server still needs an end-to-end test. The local MCP handshake, tool discovery and invocation are covered by an automated mock-server test.
- Non-MCP services require a dedicated adapter; a ChatGPT connector does not automatically become a MycoMind plugin.

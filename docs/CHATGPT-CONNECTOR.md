# ChatGPT ↔ MycoMind XX1 connector

This connector exposes a deliberately read-only subset of MycoMind XX1 over the Model Context Protocol (MCP). It reuses XX1's existing database, plugin manager and component-library MCP server.

## Tools exposed

- `mycomind_list_projects` — list project IDs, names, workspace paths and update times.
- `mycomind_get_project_status` — inspect one project's recent agent runs.
- `mycomind_read_project_file` — read a bounded text file inside a selected project.
- `mycomind_search_component_library` — search the existing reusable component and engine library.

It does not expose arbitrary shell execution, file writes, deletion, Git pushes, deployment, browser control or unrestricted tool execution. File reads block environment files, credential-like names, dependency/build folders, Git internals, symlinks and paths outside the selected project. File reads are capped at 256 KB.

## Recommended: ChatGPT Desktop local plugin

XX1 also provides a local stdio MCP app, which avoids publishing a network endpoint or creating a tunnel. It runs on the same Mac as MycoMind and shares the same local database and workspace. This is the preferred route for a personal installation.

1. Install/open ChatGPT Desktop on the Mac where XX1 is installed.
2. Use Plugin Creator to create a private plugin with a local MCP app.
3. Configure its command to run `npm` with arguments `--prefix`, the absolute path to the `mycomindxx1` repository, `run`, `mcp:chatgpt`. Replace the repository path with the real path on that Mac.
4. The local app starts `apps/server/src/chatgpt-local-mcp.ts` through the existing `tsx` dependency. It resolves the repository root from its own source location, opens the existing XX1 database, and connects to the existing component-library MCP provider.
5. Select the plugin in ChatGPT Desktop and test the four read-only tools.

Local MCP apps run in ChatGPT Desktop only; saving a plugin with local apps does not make those tools available on ChatGPT web or mobile. Plan and account eligibility still depend on the plugin capabilities available to the account. See the Plugins in ChatGPT help page for current details.

## Optional: enable the authenticated remote MCP endpoint

Use this only if you specifically need ChatGPT web or another remote MCP client to reach XX1. It requires an HTTPS endpoint or a supported Secure MCP Tunnel.

## Enable the remote MCP endpoint

The remote HTTP endpoint is disabled unless a bearer token is configured.

1. Generate a unique token locally: `openssl rand -hex 32`.
2. Set `MYCOMIND_CHATGPT_MCP_TOKEN` in the environment used to start MycoMind. Do not commit the token, place it in source code, or paste it into project files.
3. Optional settings:
   - `MYCOMIND_CHATGPT_MCP_HOST` — defaults to `127.0.0.1`; keep loopback binding.
   - `MYCOMIND_CHATGPT_MCP_PORT` — defaults to `4327`.
4. Restart MycoMind XX1. The server logs whether the endpoint is enabled and its local address; it never logs the token.
5. Local endpoint: `http://127.0.0.1:4327/mcp`.

## Remote connection

ChatGPT's custom MCP server connection requires a reachable HTTPS endpoint, or a supported Secure MCP Tunnel. For a local-only MycoMind instance, use a private, authenticated tunnel from the Mac to the endpoint. Do not bind this MCP server to `0.0.0.0`, forward port 4327 directly from the router, or publish an unauthenticated endpoint.

When configuring the custom MCP server, use the HTTPS tunnel URL ending in `/mcp` and configure Bearer authentication with the generated token. Confirm the ChatGPT connection supports the selected authentication method before enabling it. Keep the token private and revoke/rotate it if it is exposed.

## ChatGPT plan availability

OpenAI's current Help Center documentation says custom remote MCP server connections and full MCP support are available on ChatGPT Business and Enterprise/Edu. Pro users can connect custom remote MCP servers with read/fetch permissions. Free is not listed as supported for custom remote MCP server connections. Local MCP apps are a separate ChatGPT Desktop plugin capability; availability depends on the account and plugin capabilities shown in the product. Confirm eligibility in ChatGPT Desktop before considering a plan change.

References:
- https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt
- https://help.openai.com/en/articles/20001256-plugins-in-chatgpt

## Validation checklist

- [ ] Run the local stdio app through `npm run mcp:chatgpt` and confirm MCP tool discovery.\n- [ ] Test project listing, project status and safe file reads from ChatGPT Desktop.\n- [ ] Test component-library search with the existing local library available.\n- [ ] For the optional remote endpoint, start XX1 with a locally generated bearer token.
- [ ] Verify unauthenticated requests receive HTTP 401.
- [ ] Verify authenticated MCP tool discovery returns only the four documented tools.
- [ ] Test listing projects and reading a safe project file.
- [ ] Test blocked paths, environment files, symlinks, files over 256 KB and unknown project IDs.
- [ ] Test component-library search after the local library plugin has connected.
- [ ] Only then expose the endpoint through a private HTTPS tunnel and connect ChatGPT.

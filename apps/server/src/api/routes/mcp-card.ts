// Discovery documents for MCP directories, served without auth from the MCP
// origin (api.nvoke.run), next to the OAuth metadata in mcp.ts. /mcp itself
// keeps answering 401 to anonymous calls, which is what starts a client's
// OAuth sign-in, so directories that cannot sign in read these instead.
//
// - /.well-known/mcp/server-card.json: Smithery's static server card, read
//   when its scanner cannot list the tools behind auth. The shape follows
//   the MCP SDK types (serverInfo, tools with inputSchema, ...) plus the
//   registry identity from apps/server/mcp/server.json.
// - /.well-known/glama.json: Glama's ownership proof for the connector.
//
// Tools come from MCP_TOOLS in packages/shared/src/catalog.ts, the same list
// /mcp registers, so the card cannot drift from the server.

import { z } from 'zod';
import { LATEST_PROTOCOL_VERSION } from '@modelcontextprotocol/sdk/types.js';
import { MCP_INSTRUCTIONS, MCP_TOOLS } from '@nvoke/shared';
import { VERSION } from '../../version.js';

/** The official MCP Registry entry. apps/server/mcp/server.json must match (a test checks). */
export const MCP_REGISTRY = {
  name: 'run.nvoke/nvoke',
  title: 'nvoke',
  description: 'Find companies and verified business emails: search, wait for checks, export leads.',
} as const;

/** The address nvoke publishes for contact (apps/site/lib/site.ts). */
export const MCP_MAINTAINER_EMAIL = 'hello@nvoke.run';

export interface McpCardOptions {
  apiUrl: string;
  siteUrl: string;
  /** Whether OAuth (Clerk) is on. API keys work either way. */
  oauth: boolean;
}

export function mcpServerCard({ apiUrl, siteUrl, oauth }: McpCardOptions) {
  const url = new URL('/mcp', apiUrl).toString();
  const websiteUrl = new URL('/docs/mcp', siteUrl).toString();
  return {
    serverInfo: { name: 'nvoke', title: MCP_REGISTRY.title, version: VERSION, description: MCP_REGISTRY.description, websiteUrl },
    name: MCP_REGISTRY.name,
    title: MCP_REGISTRY.title,
    description: MCP_REGISTRY.description,
    websiteUrl,
    documentationUrl: websiteUrl,
    remotes: [{ type: 'streamable-http', url }],
    serverUrl: url,
    protocolVersion: LATEST_PROTOCOL_VERSION,
    transport: { type: 'streamable-http', endpoint: '/mcp' },
    capabilities: { tools: {} },
    authentication: { required: true, schemes: oauth ? ['oauth2', 'bearer'] : ['bearer'] },
    instructions: MCP_INSTRUCTIONS,
    tools: MCP_TOOLS.map((tool) => {
      const inputSchema = z.toJSONSchema(tool.input, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
      delete inputSchema['$schema'];
      return {
        name: tool.name,
        title: tool.title,
        description: tool.description,
        inputSchema,
        annotations: { title: tool.title, readOnlyHint: tool.readOnly, destructiveHint: tool.destructive, openWorldHint: false },
      };
    }),
    resources: [],
    prompts: [],
  };
}

/**
 * Glama's connector ownership file (https://glama.ai/mcp/schemas/connector.json).
 * `claim` holds the tokens from Glama's "Claim ownership" panel (GLAMA_CLAIM);
 * the email form is Glama's older way and needs a Glama account on that address.
 */
export function glamaOwnership(claims: string[]) {
  return {
    $schema: 'https://glama.ai/mcp/schemas/connector.json',
    ...(claims.length === 1 ? { claim: claims[0] } : claims.length > 1 ? { claim: claims } : {}),
    maintainers: [{ email: MCP_MAINTAINER_EMAIL }],
  };
}

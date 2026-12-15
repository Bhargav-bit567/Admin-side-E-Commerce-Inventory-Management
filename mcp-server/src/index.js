import 'dotenv/config';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ErrorCode,
  McpError
} from '@modelcontextprotocol/sdk/types.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { tools, executeTool } from './tools/index.js';

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());

// API key middleware for HTTP transport
app.use('/mcp', (req, res, next) => {
  const apiKey = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '');
  if (apiKey !== process.env.MCP_API_KEY) {
    return res.status(401).json({ error: 'Invalid MCP API key' });
  }
  next();
});

function createServer() {
  const server = new Server(
    { name: 'nike-ims-mcp', version: '1.0.0' },
    { capabilities: { tools: {} } }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map(t => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema
    }))
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    const tool = tools.find(t => t.name === name);
    if (!tool) throw new McpError(ErrorCode.MethodNotFound, `Tool not found: ${name}`);

    try {
      const result = await executeTool(name, args);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
      };
    } catch (err) {
      throw new McpError(ErrorCode.InternalError, err.message);
    }
  });

  return server;
}

// HTTP endpoint for remote MCP clients
app.post('/mcp', async (req, res) => {
  const server = createServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: () => Math.random().toString(36).slice(2) });
  res.on('close', () => transport.close());
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    server: 'nike-ims-mcp',
    tools: tools.map(t => t.name),
    timestamp: new Date().toISOString()
  });
});

// Start HTTP server
const PORT = process.env.MCP_PORT || 4001;
app.listen(PORT, () => {
  console.log(`🔌 Nike IMS MCP Server running on port ${PORT}`);
  console.log(`   Health: http://localhost:${PORT}/health`);
  console.log(`   MCP endpoint: http://localhost:${PORT}/mcp`);
  console.log(`   Tools: ${tools.map(t => t.name).join(', ')}`);
});

// Also support stdio transport for local MCP clients (Claude Desktop etc.)
if (process.argv.includes('--stdio')) {
  const server = createServer();
  const transport = new StdioServerTransport();
  server.connect(transport);
  console.error('MCP server running on stdio');
}

export default app;

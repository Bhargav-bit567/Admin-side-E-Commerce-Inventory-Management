# Auth & RBAC Documentation

## Human Authentication

### Flow
1. POST `/api/auth/login` with `{ email, password }`
2. Server validates credentials, returns JWT token + user object
3. Client stores token in localStorage, sends as `Authorization: Bearer <token>`
4. Token expires after 7 days (configurable via `JWT_EXPIRES_IN`)

### Human Roles

| Role | Products | Inventory | Sales | Users | Agents | Prompt CRUD |
|------|----------|-----------|-------|-------|--------|-------------|
| **admin** | Read/Write/Delete | Read/Write | Read/Write | Full | Full | Full |
| **inventory_manager** | Read/Write | Read/Write | Read | None | None | Write allowed |
| **analyst** | Read | Read | Read | None | None | Read-only queries |
| **viewer** | Read | Read | None | None | None | Read-only queries |

### Demo Credentials
| Role | Email | Password |
|------|-------|----------|
| admin | admin@nike-ims.com | Admin@1234 |
| inventory_manager | inventory@nike-ims.com | Manager@1234 |
| analyst | analyst@nike-ims.com | Analyst@1234 |
| viewer | viewer@nike-ims.com | Viewer@1234 |

---

## Agent Authentication

### Token-Based Flow
1. Admin calls POST `/api/auth/agent/login` (requires admin JWT)
2. Server generates an opaque API key token (`agent_<uuid>`)
3. Agent includes token as: `X-Agent-Token: <token>` header (or `X-API-Key`)
4. Server validates token, checks role, enforces RBAC

### Agent Roles

| Role | GET endpoints | Inventory Update | Full Admin |
|------|---------------|------------------|------------|
| **agent_read** | ✓ | ✗ | ✗ |
| **agent_write** | ✓ | ✓ | ✗ |
| **agent_admin** | ✓ | ✓ | ✓ |

### Agent API Endpoints
All under `/api/agent/*`, require `X-Agent-Token` header.

```
GET  /api/agent/catalog          — product catalog
GET  /api/agent/inventory        — inventory levels
GET  /api/agent/inventory/summary — health metrics
GET  /api/agent/products/:sku    — product + inventory + sales
GET  /api/agent/sales            — sales records
GET  /api/agent/sales/summary    — revenue aggregates
POST /api/agent/inventory/update — update stock (agent_write+)
GET  /api/agent/schema           — data schema for LLMs
GET  /api/agent/health           — health check
```

---

## MCP Server Authentication

The MCP server uses a separate API key (`MCP_API_KEY`) for HTTP transport:

```bash
# HTTP transport (remote agents)
curl -X POST http://localhost:4001/mcp \
  -H "X-API-Key: YOUR_MCP_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"tools/list","params":{},"id":1}'
```

For stdio transport (Claude Desktop, local agents):
- Configure via `mcp.json` with the agent token passed as env var
- No separate API key needed for stdio

---

## Audit Logging

Every authenticated action is logged to the `audit_logs` table:
- `actor_type`: `user` or `agent`
- `user_id` or `agent_name`: identifies who performed the action
- `action`: what was done (LOGIN, CREATE, UPDATE, DELETE, PROMPT_QUERY, etc.)
- `resource`: which table/resource was affected
- `ip_address`: client IP

Viewable at: Admin Panel → Users → Audit Log tab

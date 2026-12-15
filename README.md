# Nike IMS — Admin-Side E-Commerce Inventory Management System

A full-stack admin panel for Nike's D2C inventory, built with prompt-ready AI interfaces, agent-ready JSON APIs, and an MCP server.

## Live Links

| Service | URL |
|---------|-----|
| Admin Panel | http://localhost:3000 |
| Backend API | http://localhost:4000 |
| MCP Server | http://localhost:4001 |
| Agent API | http://localhost:4000/api/agent |
| Health Check | http://localhost:4000/health |

## Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18, Vite, TailwindCSS, Recharts, React Query |
| Backend | Node.js, Express.js, Knex ORM, SQLite |
| Auth | JWT (humans), API key tokens (agents) |
| AI | OpenAI GPT-4o (prompt CRUD + dashboard generation) |
| Excel | xlsx library (upload/download .xlsx, .csv) |
| MCP | @modelcontextprotocol/sdk (10 tools) |

## Test Credentials

### Human Accounts
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@nike-ims.com | Admin@1234 |
| Inventory Manager | inventory@nike-ims.com | Manager@1234 |
| Analyst | analyst@nike-ims.com | Analyst@1234 |
| Viewer | viewer@nike-ims.com | Viewer@1234 |

### Agent Tokens
Run `node seeds/seed.js` from the `backend/` directory. The seed script prints 3 agent tokens:
- `agent_ro_...` — read-only
- `agent_rw_...` — read + write
- `agent_adm_...` — admin

Or create new tokens via Admin Panel → AI Agents → Create Token.

---

## Local Setup

### Prerequisites
- Node.js 18+
- An OpenAI API key (for prompt features)

### 1. Clone & configure

```bash
git clone <your-repo-url>
cd nike-ims

# Backend env
cp backend/.env.example backend/.env
# Edit backend/.env — set JWT_SECRET, OPENAI_API_KEY
```

### 2. Backend

```bash
cd backend
npm install
node migrations/run.js      # creates SQLite tables
node seeds/seed.js           # loads Nike products + 500 sales records
npm run dev                  # starts on :4000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev                  # starts on :3000
```

### 4. MCP Server

```bash
cd mcp-server
npm install
# Edit .env: set AGENT_TOKEN to one of the tokens from seed output
npm start                    # starts on :4001
```

---

## Example Prompts (AI Prompt Page)

```
Show me all products in the Running category
What are the top 5 products by revenue in the last 30 days?
List all inventory with quantity below 20
Show me total revenue by channel
What products are out of stock?
Generate a sales dashboard for the last 30 days
Add a new product: SKU NK-TEST-001, name Test Shoe, price $99.99
Update the quantity of size 10 Air Force 1s to 100 units
Show me sales from the online channel
Download the inventory as Excel
```

---

## Agent API Examples (curl)

```bash
# Get product catalog
curl http://localhost:4000/api/agent/catalog \
  -H "X-Agent-Token: YOUR_TOKEN"

# Get low stock items
curl "http://localhost:4000/api/agent/inventory?low_stock=true" \
  -H "X-Agent-Token: YOUR_TOKEN"

# Get a specific product
curl http://localhost:4000/api/agent/products/NK-AF1-WHT-10 \
  -H "X-Agent-Token: YOUR_TOKEN"

# Update inventory (requires agent_write or agent_admin token)
curl -X POST http://localhost:4000/api/agent/inventory/update \
  -H "X-Agent-Token: YOUR_WRITE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"sku":"NK-AF1-WHT-10","size":"10","adjustment":-5}'

# Get sales summary
curl http://localhost:4000/api/agent/sales/summary \
  -H "X-Agent-Token: YOUR_TOKEN"
```

---

## MCP Server Examples

```bash
# List tools
curl -X POST http://localhost:4001/mcp \
  -H "X-API-Key: YOUR_MCP_KEY" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"tools/list","params":{},"id":1}'

# Call a tool
curl -X POST http://localhost:4001/mcp \
  -H "X-API-Key: YOUR_MCP_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc":"2.0",
    "method":"tools/call",
    "params":{"name":"get_inventory_summary","arguments":{}},
    "id":2
  }'
```

### Claude Desktop / Kiro MCP Config

Add to `~/.kiro/settings/mcp.json`:

```json
{
  "mcpServers": {
    "nike-ims": {
      "command": "node",
      "args": ["mcp-server/src/index.js", "--stdio"],
      "env": {
        "BACKEND_URL": "http://localhost:4000",
        "AGENT_TOKEN": "YOUR_AGENT_TOKEN"
      }
    }
  }
}
```

---

## Project Structure

```
nike-ims/
├── backend/
│   ├── src/
│   │   ├── index.js           Main Express app
│   │   ├── database.js        Knex/SQLite config
│   │   ├── middleware/auth.js  JWT + agent token auth + RBAC
│   │   └── routes/
│   │       ├── auth.js        Login, agent token management
│   │       ├── products.js    Product CRUD
│   │       ├── inventory.js   Inventory management
│   │       ├── sales.js       Sales data + analytics
│   │       ├── users.js       User management + audit logs
│   │       ├── excel.js       Upload/download .xlsx
│   │       ├── prompt.js      GPT-4o prompt interface
│   │       ├── dashboard.js   Analytics endpoints
│   │       └── agent.js       Agent-ready JSON endpoints
│   ├── migrations/run.js      Database schema setup
│   ├── seeds/seed.js          Nike brand data seeder
│   └── .env.example
├── frontend/
│   └── src/
│       ├── pages/             Dashboard, Products, Inventory, Sales, Prompt, Excel, Users, Agents
│       ├── components/Layout.jsx
│       ├── context/AuthContext.jsx
│       └── services/api.js
├── mcp-server/
│   └── src/
│       ├── index.js           MCP server (HTTP + stdio)
│       └── tools/index.js     10 MCP tools
├── sample-data/
│   ├── sample_inventory.csv
│   └── sample_products.csv
├── docs/
│   ├── architecture.md
│   ├── auth-rbac.md
│   └── setup-prompt.md
└── README.md
```

---

## Features Checklist

- [x] Nike brand data with 15 products, 500+ sales records
- [x] Admin panel with Dashboard, Products, Inventory, Sales pages
- [x] Excel upload/download (inventory, products, sales)
- [x] Human auth with JWT + 4 RBAC roles
- [x] AI Prompt interface (GPT-4o powered CRUD + analytics)
- [x] Prompt-generated dashboards (via `/api/prompt/dashboard`)
- [x] Agent-ready JSON endpoints (`/api/agent/*`)
- [x] Agent authentication (API key tokens)
- [x] Agent RBAC (agent_read, agent_write, agent_admin)
- [x] MCP server with 10 tools (HTTP + stdio)
- [x] Audit logging for all actions
- [x] Architecture docs, auth docs, setup prompt

# Architecture Diagram

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    Nike IMS — Architecture                       │
└─────────────────────────────────────────────────────────────────┘

┌──────────────┐     JWT Auth      ┌──────────────────────────────┐
│   Browser    │◄─────────────────►│         Backend API           │
│  React SPA   │   REST / JSON     │      Express.js :4000         │
│  (port 3000) │                   │                               │
└──────────────┘                   │  ┌─────────────────────────┐  │
                                   │  │      Route Handlers      │  │
┌──────────────┐    Agent Token    │  │  /api/auth              │  │
│  AI Agents   │◄─────────────────►│  │  /api/products          │  │
│  (external)  │   X-Agent-Token   │  │  /api/inventory         │  │
└──────────────┘                   │  │  /api/sales             │  │
                                   │  │  /api/prompt (GPT-4o)   │  │
┌──────────────┐    MCP Protocol   │  │  /api/excel (XLSX)      │  │
│ Claude/GPT/  │◄─────────────────►│  │  /api/agent (JSON)      │  │
│ Other LLMs   │    HTTP + stdio   │  │  /api/dashboard         │  │
└──────────────┘                   │  └─────────────────────────┘  │
       ▲                           │              │                  │
       │                           │              ▼                  │
┌──────────────┐    API Calls      │  ┌─────────────────────────┐  │
│  MCP Server  │──────────────────►│  │   SQLite Database        │  │
│  :4001       │                   │  │   (Knex ORM)            │  │
│  10 tools    │                   │  │                         │  │
└──────────────┘                   │  │  Tables:                │  │
                                   │  │  • users                │  │
                                   │  │  • agent_tokens         │  │
                                   │  │  • products             │  │
                                   │  │  • categories           │  │
                                   │  │  • inventory            │  │
                                   │  │  • sales                │  │
                                   │  │  • audit_logs           │  │
                                   │  └─────────────────────────┘  │
                                   └──────────────────────────────┘
```

## Component Flow

```
Admin User ──► Login (JWT) ──► Admin Panel
                               ├── Dashboard (charts)
                               ├── Products (CRUD)
                               ├── Inventory (stock mgmt)
                               ├── Sales (analytics)
                               ├── AI Prompt (GPT-4o SQL gen)
                               ├── Excel Tools (upload/download)
                               ├── Users & RBAC (admin only)
                               └── Agent Management (admin only)

AI Agent ──► API Key ──► /api/agent/*
                         ├── GET /catalog
                         ├── GET /inventory
                         ├── GET /sales
                         ├── POST /inventory/update (write+)
                         └── GET /schema

MCP Client ──► API Key ──► MCP Server :4001
                            ├── get_catalog
                            ├── get_inventory
                            ├── get_product_detail
                            ├── get_sales
                            ├── update_inventory
                            ├── get_low_stock_alerts
                            └── get_dashboard
```

## Data Flow for Prompt CRUD

```
User types prompt
      │
      ▼
POST /api/prompt/execute
      │
      ▼
OpenAI GPT-4o (system prompt with schema + user role)
      │
      ▼
JSON response: { action, sql, params, explanation }
      │
      ├── action: query    → db.raw(sql) → return rows
      ├── action: mutation → db.raw(sql) → confirm
      ├── action: dashboard → return dashboard data
      └── action: excel_*  → redirect to Excel page
```

## Security Layers

```
Request ──► Rate Limiter (500 req/15min)
         ──► CORS (whitelist frontend URL)
         ──► Helmet (security headers)
         ──► JWT / Agent Token validation
         ──► Role-based authorization
         ──► Audit Log
         ──► Response
```

# Setup Prompt & Workflow

## Reusable Setup Prompt

Use this prompt with an AI assistant (Claude, GPT-4, etc.) to set up a new brand's IMS:

---

```
You are setting up an Admin Inventory Management System for a D2C brand.

Brand: [BRAND_NAME]
Brand URL: [BRAND_URL]
Database/CSV upload: [ATTACHED_FILE]

Tasks:
1. Analyze the brand URL and extract: product categories, SKU format, price range, gender targeting
2. Generate a seed script that creates:
   - Product categories matching the brand
   - 10–20 sample products with realistic SKUs, names, prices
   - Inventory for each product across 3 warehouses (Main, East, West)
   - 200+ sales records over last 90 days
3. Output the seed data as:
   a) A SQL INSERT script for the SQLite schema
   b) Two CSV files: products.csv and inventory.csv (matching the upload format below)

Products CSV format: SKU, Name, Price, CostPrice, Category, Gender, Color, Material, Description
Inventory CSV format: SKU, Size, Quantity, Warehouse

4. Create an agentic JSON snapshot — a single JSON object containing:
{
  "brand": "...",
  "catalog": [...],      // all products
  "inventory_summary": {...},
  "agent_endpoints": {
    "catalog": "/api/agent/catalog",
    "inventory": "/api/agent/inventory",
    "sales": "/api/agent/sales"
  }
}

This JSON can be served at /api/agent/catalog by the backend.
```

---

## Workflow Steps

### Step 1: Clone & Configure
```bash
git clone <repo>
cd nike-ims
cp backend/.env.example backend/.env
# Fill in: JWT_SECRET, OPENAI_API_KEY, DB_PATH
```

### Step 2: Install & Migrate
```bash
cd backend && npm install
node migrations/run.js
node seeds/seed.js        # loads Nike brand data
```

### Step 3: Run Backend
```bash
npm run dev               # starts on :4000
```

### Step 4: Run Frontend
```bash
cd ../frontend && npm install && npm run dev   # starts on :3000
```

### Step 5: Configure MCP Server
```bash
cd ../mcp-server && npm install
# Copy agent token from seed output into .env AGENT_TOKEN
npm start                 # starts on :4001
```

### Step 6: Upload Brand Data (if replacing Nike)
1. Prepare `products.csv` and `inventory.csv` using the template format
2. Go to Admin Panel → Excel Tools → Upload Products
3. Then Upload Inventory
4. Verify at Products and Inventory pages

### Step 7: Generate Agentic Snapshot
```bash
# Hit this endpoint to get a full JSON snapshot for agents:
curl http://localhost:4000/api/agent/catalog \
  -H "X-Agent-Token: YOUR_AGENT_TOKEN"
```

---

## Switching to a New Brand

1. Run the Setup Prompt above with your brand's URL
2. Delete `backend/data/nike_ims.db`
3. Run migrations + new seed script
4. Upload any extra products/inventory via Excel
5. Update `brand: 'Nike'` → your brand name in `seeds/seed.js`

---

## Shopify Integration Notes (Optional)

To sync with Shopify:
1. Set `SHOPIFY_STORE_URL` and `SHOPIFY_ACCESS_TOKEN` in `.env`
2. Use Shopify Admin API to pull products: `GET /admin/api/2024-01/products.json`
3. Transform response to match the seed format and upload via Excel
4. The admin panel serves as the single source of truth; Shopify is a data source only

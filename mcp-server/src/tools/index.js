import fetch from 'node-fetch';

const BACKEND = process.env.BACKEND_URL || 'http://localhost:4000';
const TOKEN = process.env.AGENT_TOKEN || '';

async function api(path, method = 'GET', body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Agent-Token': TOKEN }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${BACKEND}${path}`, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `API error ${res.status}`);
  }
  return res.json();
}

export const tools = [
  {
    name: 'get_catalog',
    description: 'Get the full Nike product catalog with product details, pricing, and categories.',
    inputSchema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Filter by category slug (e.g., running, basketball)' },
        gender: { type: 'string', description: 'Filter by gender (Men, Women, Unisex)' }
      }
    }
  },
  {
    name: 'get_inventory',
    description: 'Get current inventory levels for Nike products.',
    inputSchema: {
      type: 'object',
      properties: {
        sku: { type: 'string', description: 'Filter by product SKU' },
        warehouse: { type: 'string', description: 'Filter by warehouse name' },
        low_stock: { type: 'boolean', description: 'Show only low-stock items' }
      }
    }
  },
  {
    name: 'get_inventory_summary',
    description: 'Get a summary of total inventory value, units, and stock health metrics.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'get_product_detail',
    description: 'Get detailed information about a specific product by SKU, including inventory and sales.',
    inputSchema: {
      type: 'object',
      required: ['sku'],
      properties: {
        sku: { type: 'string', description: 'Product SKU (e.g., NK-AF1-WHT-10)' }
      }
    }
  },
  {
    name: 'get_sales',
    description: 'Get sales data with optional filters.',
    inputSchema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'Start date (ISO format)' },
        to: { type: 'string', description: 'End date (ISO format)' },
        channel: { type: 'string', description: 'Sales channel (online, retail, direct)' },
        limit: { type: 'number', description: 'Max records to return' }
      }
    }
  },
  {
    name: 'get_sales_summary',
    description: 'Get aggregated sales summary including revenue, orders, and breakdown by channel and region.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'update_inventory',
    description: 'Update inventory quantity for a specific product SKU and size. Requires agent_write or agent_admin role.',
    inputSchema: {
      type: 'object',
      required: ['sku', 'size'],
      properties: {
        sku: { type: 'string', description: 'Product SKU' },
        size: { type: 'string', description: 'Product size' },
        warehouse: { type: 'string', description: 'Warehouse name (default: Main Warehouse)' },
        quantity: { type: 'number', description: 'New absolute quantity' },
        adjustment: { type: 'number', description: 'Relative adjustment (positive or negative)' }
      }
    }
  },
  {
    name: 'get_low_stock_alerts',
    description: 'Get all products that are at or below their reorder level.',
    inputSchema: { type: 'object', properties: {} }
  },
  {
    name: 'get_dashboard',
    description: 'Get a full dashboard snapshot with KPIs, revenue, and inventory health.',
    inputSchema: {
      type: 'object',
      properties: {
        period: { type: 'string', description: 'Time period: 7d, 30d, or 90d (default: 30d)' }
      }
    }
  },
  {
    name: 'search_products',
    description: 'Search for Nike products by name, SKU, or keyword.',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string', description: 'Search term' }
      }
    }
  }
];

export async function executeTool(name, args = {}) {
  switch (name) {
    case 'get_catalog': {
      const params = new URLSearchParams();
      if (args.category) params.set('category', args.category);
      if (args.gender) params.set('gender', args.gender);
      return api(`/api/agent/catalog?${params}`);
    }
    case 'get_inventory': {
      const params = new URLSearchParams();
      if (args.sku) params.set('sku', args.sku);
      if (args.warehouse) params.set('warehouse', args.warehouse);
      if (args.low_stock) params.set('low_stock', 'true');
      return api(`/api/agent/inventory?${params}`);
    }
    case 'get_inventory_summary':
      return api('/api/agent/inventory/summary');
    case 'get_product_detail':
      return api(`/api/agent/products/${encodeURIComponent(args.sku)}`);
    case 'get_sales': {
      const params = new URLSearchParams();
      if (args.from) params.set('from', args.from);
      if (args.to) params.set('to', args.to);
      if (args.channel) params.set('channel', args.channel);
      if (args.limit) params.set('limit', args.limit);
      return api(`/api/agent/sales?${params}`);
    }
    case 'get_sales_summary':
      return api('/api/agent/sales/summary');
    case 'update_inventory':
      return api('/api/agent/inventory/update', 'POST', args);
    case 'get_low_stock_alerts':
      return api('/api/agent/inventory?low_stock=true');
    case 'get_dashboard': {
      const period = args.period || '30d';
      const days = period === '7d' ? '7' : period === '90d' ? '90' : '30';
      return api(`/api/dashboard/overview`);
    }
    case 'search_products': {
      const data = await api(`/api/agent/catalog`);
      const q = args.query.toLowerCase();
      const filtered = data.products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.category && p.category.toLowerCase().includes(q))
      );
      return { ...data, products: filtered, total: filtered.length };
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

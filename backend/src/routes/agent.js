/**
 * Agent-Ready JSON Endpoints
 * Served to AI agents with token-based auth and RBAC
 */
const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticateAgent, authorizeAgent, auditLog } = require('../middleware/auth');

// All agent routes require a valid agent token
router.use(authenticateAgent);

// GET /api/agent/catalog — full product catalog in agent-friendly JSON
router.get('/catalog', async (req, res) => {
  const products = await db('products')
    .leftJoin('categories', 'products.category_id', 'categories.id')
    .select(
      'products.id', 'products.sku', 'products.name', 'products.description',
      'products.brand', 'categories.name as category', 'products.price',
      'products.gender', 'products.color', 'products.material', 'products.image_url'
    )
    .where('products.is_active', true);

  await auditLog('agent', null, req.agent.name, 'GET_CATALOG', 'products', null, req.ip);

  res.json({
    agent_resource: 'catalog',
    brand: 'Nike',
    total: products.length,
    products,
    _links: {
      inventory: '/api/agent/inventory',
      sales: '/api/agent/sales',
      self: '/api/agent/catalog'
    }
  });
});

// GET /api/agent/inventory — inventory data for agents
router.get('/inventory', async (req, res) => {
  const { product_id, low_stock, warehouse, sku } = req.query;

  let query = db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .select('inventory.*', 'products.name as product_name', 'products.sku', 'products.price')
    .where('products.is_active', true);

  if (product_id) query = query.where('inventory.product_id', product_id);
  if (sku) query = query.where('products.sku', sku);
  if (warehouse) query = query.where('inventory.warehouse', warehouse);
  if (low_stock === 'true') query = query.whereRaw('inventory.quantity <= inventory.reorder_level');

  const data = await query.orderBy('inventory.quantity', 'asc');

  await auditLog('agent', null, req.agent.name, 'GET_INVENTORY', 'inventory', { filters: { product_id, low_stock, warehouse } }, req.ip);

  res.json({
    agent_resource: 'inventory',
    total: data.length,
    inventory: data,
    _links: {
      catalog: '/api/agent/catalog',
      self: '/api/agent/inventory'
    }
  });
});

// GET /api/agent/inventory/summary
router.get('/inventory/summary', async (req, res) => {
  const summary = await db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .where('products.is_active', true)
    .select(
      db.raw('SUM(inventory.quantity) as total_units'),
      db.raw('SUM(inventory.quantity * products.price) as total_value'),
      db.raw('COUNT(DISTINCT inventory.product_id) as total_products'),
      db.raw('SUM(CASE WHEN inventory.quantity <= inventory.reorder_level THEN 1 ELSE 0 END) as low_stock_items'),
      db.raw('SUM(CASE WHEN inventory.quantity = 0 THEN 1 ELSE 0 END) as out_of_stock_items')
    ).first();

  res.json({ agent_resource: 'inventory_summary', ...summary });
});

// GET /api/agent/sales — sales data
router.get('/sales', async (req, res) => {
  const { from, to, channel, limit = 100 } = req.query;
  let query = db('sales')
    .leftJoin('products', 'sales.product_id', 'products.id')
    .select('sales.*', 'products.name as product_name', 'products.sku')
    .orderBy('sales.sold_at', 'desc')
    .limit(parseInt(limit));

  if (from) query = query.where('sales.sold_at', '>=', from);
  if (to) query = query.where('sales.sold_at', '<=', to);
  if (channel) query = query.where('sales.channel', channel);

  const data = await query;
  await auditLog('agent', null, req.agent.name, 'GET_SALES', 'sales', { filters: { from, to, channel } }, req.ip);
  res.json({ agent_resource: 'sales', total: data.length, sales: data });
});

// GET /api/agent/sales/summary
router.get('/sales/summary', async (req, res) => {
  const summary = await db('sales').select(
    db.raw('SUM(total_amount) as total_revenue'),
    db.raw('COUNT(DISTINCT order_id) as total_orders'),
    db.raw('SUM(quantity) as total_units'),
    db.raw('AVG(total_amount) as avg_order_value')
  ).first();

  const byChannel = await db('sales').groupBy('channel').select('channel', db.raw('SUM(total_amount) as revenue'), db.raw('COUNT(*) as orders'));
  const byRegion = await db('sales').groupBy('region').select('region', db.raw('SUM(total_amount) as revenue'));

  res.json({ agent_resource: 'sales_summary', ...summary, by_channel: byChannel, by_region: byRegion });
});

// GET /api/agent/products/:sku — single product lookup
router.get('/products/:sku', async (req, res) => {
  const product = await db('products')
    .leftJoin('categories', 'products.category_id', 'categories.id')
    .select('products.*', 'categories.name as category')
    .where('products.sku', req.params.sku)
    .first();

  if (!product) return res.status(404).json({ error: 'Product not found', sku: req.params.sku });

  const inventory = await db('inventory').where('product_id', product.id);
  const sales = await db('sales').where('product_id', product.id).select(db.raw('SUM(total_amount) as revenue'), db.raw('SUM(quantity) as units')).first();

  res.json({ agent_resource: 'product_detail', ...product, inventory, sales_summary: sales });
});

// POST /api/agent/inventory/update — agents with write role can update stock
router.post('/inventory/update', authorizeAgent('agent_write', 'agent_admin'), async (req, res) => {
  const { sku, size, warehouse, quantity, adjustment } = req.body;
  if (!sku || !size) return res.status(400).json({ error: 'sku and size required' });

  const product = await db('products').where('sku', sku).first();
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const wh = warehouse || 'Main Warehouse';
  const item = await db('inventory').where({ product_id: product.id, size, warehouse: wh }).first();
  if (!item) return res.status(404).json({ error: 'Inventory record not found' });

  let newQty;
  if (adjustment !== undefined) {
    newQty = Math.max(0, item.quantity + adjustment);
  } else if (quantity !== undefined) {
    newQty = Math.max(0, quantity);
  } else {
    return res.status(400).json({ error: 'quantity or adjustment required' });
  }

  await db('inventory').where('id', item.id).update({ quantity: newQty, updated_at: new Date().toISOString() });
  await auditLog('agent', null, req.agent.name, 'UPDATE_INVENTORY', 'inventory', { sku, size, wh, newQty }, req.ip);

  res.json({ success: true, sku, size, warehouse: wh, previous_quantity: item.quantity, new_quantity: newQty });
});

// GET /api/agent/health — agent-facing health check
router.get('/health', async (req, res) => {
  res.json({
    status: 'ok',
    agent: req.agent.name,
    role: req.agent.role,
    timestamp: new Date().toISOString(),
    endpoints: ['/api/agent/catalog', '/api/agent/inventory', '/api/agent/sales', '/api/agent/products/:sku']
  });
});

// GET /api/agent/schema — data schema for LLMs
router.get('/schema', async (req, res) => {
  res.json({
    agent_resource: 'schema',
    description: 'Nike Inventory Management System — Data Schema for AI Agents',
    tables: {
      products: { columns: ['id', 'sku', 'name', 'description', 'brand', 'category_id', 'price', 'cost_price', 'gender', 'color', 'material', 'is_active'] },
      inventory: { columns: ['id', 'product_id', 'size', 'warehouse', 'quantity', 'reserved_quantity', 'reorder_level'] },
      sales: { columns: ['id', 'order_id', 'product_id', 'size', 'quantity', 'unit_price', 'total_amount', 'channel', 'region', 'customer_segment', 'sold_at'] },
      categories: { columns: ['id', 'name', 'slug', 'description'] }
    },
    agent_roles: {
      agent_read: 'GET endpoints only',
      agent_write: 'GET + inventory updates',
      agent_admin: 'Full access'
    }
  });
});

module.exports = router;

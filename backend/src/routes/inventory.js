const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate, authorize, auditLog } = require('../middleware/auth');

// GET /api/inventory
router.get('/', authenticate, async (req, res) => {
  const { product_id, warehouse, low_stock, page = 1, limit = 50 } = req.query;
  let query = db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .leftJoin('categories', 'products.category_id', 'categories.id')
    .select(
      'inventory.*',
      'products.name as product_name',
      'products.sku',
      'products.price',
      'categories.name as category_name'
    )
    .where('products.is_active', true);

  if (product_id) query = query.where('inventory.product_id', product_id);
  if (warehouse) query = query.where('inventory.warehouse', warehouse);
  if (low_stock === 'true') query = query.whereRaw('inventory.quantity <= inventory.reorder_level');

  const total = await query.clone().count('inventory.id as cnt').first();
  const offset = (page - 1) * limit;
  const data = await query.orderBy('inventory.quantity', 'asc').limit(limit).offset(offset);

  res.json({ data, total: total.cnt, page: +page, limit: +limit });
});

// GET /api/inventory/summary
router.get('/summary', authenticate, async (req, res) => {
  const summary = await db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .where('products.is_active', true)
    .select(
      db.raw('SUM(inventory.quantity) as total_units'),
      db.raw('SUM(inventory.quantity * products.price) as total_value'),
      db.raw('COUNT(DISTINCT inventory.product_id) as total_products'),
      db.raw('SUM(CASE WHEN inventory.quantity <= inventory.reorder_level THEN 1 ELSE 0 END) as low_stock_count'),
      db.raw('SUM(CASE WHEN inventory.quantity = 0 THEN 1 ELSE 0 END) as out_of_stock_count')
    )
    .first();

  const byWarehouse = await db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .where('products.is_active', true)
    .groupBy('inventory.warehouse')
    .select('inventory.warehouse', db.raw('SUM(inventory.quantity) as units'), db.raw('COUNT(DISTINCT inventory.product_id) as products'));

  res.json({ ...summary, by_warehouse: byWarehouse });
});

// PUT /api/inventory/:id
router.put('/:id', authenticate, authorize('admin', 'inventory_manager'), async (req, res) => {
  const { quantity, reserved_quantity, reorder_level, warehouse } = req.body;
  const item = await db('inventory').where('id', req.params.id).first();
  if (!item) return res.status(404).json({ error: 'Inventory record not found' });

  await db('inventory').where('id', req.params.id).update({
    quantity: quantity !== undefined ? quantity : item.quantity,
    reserved_quantity: reserved_quantity !== undefined ? reserved_quantity : item.reserved_quantity,
    reorder_level: reorder_level !== undefined ? reorder_level : item.reorder_level,
    warehouse: warehouse || item.warehouse,
    updated_at: new Date().toISOString()
  });

  const updated = await db('inventory').where('id', req.params.id).first();
  await auditLog('user', req.user.id, null, 'UPDATE_INVENTORY', 'inventory', { id: req.params.id }, req.ip);
  res.json(updated);
});

// POST /api/inventory/adjust
router.post('/adjust', authenticate, authorize('admin', 'inventory_manager'), async (req, res) => {
  const { product_id, size, warehouse, adjustment, reason } = req.body;
  if (!product_id || !size || adjustment === undefined) {
    return res.status(400).json({ error: 'product_id, size, adjustment required' });
  }

  const item = await db('inventory').where({ product_id, size, warehouse: warehouse || 'Main Warehouse' }).first();
  if (!item) return res.status(404).json({ error: 'Inventory record not found' });

  const newQty = Math.max(0, item.quantity + adjustment);
  await db('inventory').where('id', item.id).update({ quantity: newQty, updated_at: new Date().toISOString() });

  await auditLog('user', req.user.id, null, 'ADJUST_INVENTORY', 'inventory', { product_id, size, adjustment, reason }, req.ip);
  res.json({ id: item.id, previous_quantity: item.quantity, new_quantity: newQty, adjustment });
});

// GET /api/inventory/low-stock
router.get('/alerts/low-stock', authenticate, async (req, res) => {
  const data = await db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .leftJoin('categories', 'products.category_id', 'categories.id')
    .select('inventory.*', 'products.name as product_name', 'products.sku', 'categories.name as category_name')
    .whereRaw('inventory.quantity <= inventory.reorder_level')
    .where('products.is_active', true)
    .orderBy('inventory.quantity', 'asc');

  res.json({ data, count: data.length });
});

module.exports = router;

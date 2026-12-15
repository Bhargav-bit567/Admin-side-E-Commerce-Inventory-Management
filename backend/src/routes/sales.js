const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate, authorize, auditLog } = require('../middleware/auth');

// GET /api/sales
router.get('/', authenticate, async (req, res) => {
  const { product_id, channel, region, from, to, page = 1, limit = 50 } = req.query;
  let query = db('sales')
    .leftJoin('products', 'sales.product_id', 'products.id')
    .select('sales.*', 'products.name as product_name', 'products.sku');

  if (product_id) query = query.where('sales.product_id', product_id);
  if (channel) query = query.where('sales.channel', channel);
  if (region) query = query.where('sales.region', region);
  if (from) query = query.where('sales.sold_at', '>=', from);
  if (to) query = query.where('sales.sold_at', '<=', to);

  const total = await query.clone().count('sales.id as cnt').first();
  const offset = (page - 1) * limit;
  const data = await query.orderBy('sales.sold_at', 'desc').limit(limit).offset(offset);
  res.json({ data, total: total.cnt, page: +page, limit: +limit });
});

// GET /api/sales/summary
router.get('/summary', authenticate, async (req, res) => {
  const { from, to } = req.query;
  let q = db('sales');
  if (from) q = q.where('sold_at', '>=', from);
  if (to) q = q.where('sold_at', '<=', to);

  const summary = await q.clone().select(
    db.raw('SUM(total_amount) as total_revenue'),
    db.raw('SUM(quantity) as total_units_sold'),
    db.raw('COUNT(DISTINCT order_id) as total_orders'),
    db.raw('AVG(total_amount) as avg_order_value')
  ).first();

  const byChannel = await q.clone()
    .groupBy('channel')
    .select('channel', db.raw('SUM(total_amount) as revenue'), db.raw('COUNT(*) as orders'));

  const byRegion = await q.clone()
    .groupBy('region')
    .select('region', db.raw('SUM(total_amount) as revenue'), db.raw('COUNT(*) as orders'));

  const topProducts = await db('sales')
    .leftJoin('products', 'sales.product_id', 'products.id')
    .groupBy('sales.product_id', 'products.name', 'products.sku')
    .select('products.name', 'products.sku', db.raw('SUM(sales.total_amount) as revenue'), db.raw('SUM(sales.quantity) as units'))
    .orderBy('revenue', 'desc')
    .limit(10);

  const dailySales = await db('sales')
    .whereRaw("sold_at >= date('now', '-30 days')")
    .groupByRaw("date(sold_at)")
    .select(db.raw("date(sold_at) as date"), db.raw('SUM(total_amount) as revenue'), db.raw('COUNT(*) as orders'))
    .orderBy('date');

  res.json({ summary, by_channel: byChannel, by_region: byRegion, top_products: topProducts, daily_sales: dailySales });
});

// POST /api/sales
router.post('/', authenticate, authorize('admin', 'inventory_manager'), async (req, res) => {
  const { product_id, size, quantity, unit_price, channel, region, customer_segment, sold_at } = req.body;
  if (!product_id || !size || !quantity || !unit_price) {
    return res.status(400).json({ error: 'product_id, size, quantity, unit_price required' });
  }
  const { v4: uuidv4 } = require('uuid');
  const order_id = 'ORD-' + uuidv4().split('-')[0].toUpperCase();
  const total_amount = parseFloat((quantity * unit_price).toFixed(2));

  const [id] = await db('sales').insert({
    order_id, product_id, size, quantity, unit_price, total_amount,
    channel: channel || 'direct', region, customer_segment,
    sold_at: sold_at || new Date().toISOString()
  });

  await auditLog('user', req.user.id, null, 'CREATE_SALE', 'sales', { id, order_id }, req.ip);
  const sale = await db('sales').where('id', id).first();
  res.status(201).json(sale);
});

module.exports = router;

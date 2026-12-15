const express = require('express');
const router = express.Router();
const OpenAI = require('openai').default;
const db = require('../database');
const { authenticate, authorize, auditLog } = require('../middleware/auth');

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `You are an AI assistant for Nike's Inventory Management System.
You have access to these database tables: products, inventory, sales, categories.

Product columns: id, sku, name, description, brand, category_id, price, cost_price, gender, color, material, is_active
Inventory columns: id, product_id, size, warehouse, quantity, reserved_quantity, reorder_level
Sales columns: id, order_id, product_id, size, quantity, unit_price, total_amount, channel, region, customer_segment, sold_at
Categories columns: id, name, slug

Respond ONLY in JSON format. For database operations return:
{ "action": "query|create|update|delete|excel_download|excel_upload|dashboard", "sql": "...", "params": [], "explanation": "..." }

For dashboard requests, return:
{ "action": "dashboard", "metrics": ["revenue", "top_products", "inventory_health", "sales_by_channel"], "period": "30d|7d|90d", "explanation": "..." }

For Excel operations return:
{ "action": "excel_download", "type": "inventory|products|sales", "explanation": "..." }
or:
{ "action": "excel_upload", "type": "inventory|products", "explanation": "..." }

RBAC rules:
- admin: can do everything
- inventory_manager: can read/write products and inventory, read sales
- analyst: read-only on all tables
- viewer: read-only on products and inventory only

Always generate safe SQL. Never use DROP, TRUNCATE, or ALTER.`;

// POST /api/prompt/execute
router.post('/execute', authenticate, async (req, res) => {
  const { prompt } = req.body;
  if (!prompt) return res.status(400).json({ error: 'Prompt required' });

  try {
    const completion = await openai.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT + `\n\nUser role: ${req.user.role}` },
        { role: 'user', content: prompt }
      ],
      temperature: 0.1,
      response_format: { type: 'json_object' }
    });

    const result = JSON.parse(completion.choices[0].message.content);

    // Handle dashboard action
    if (result.action === 'dashboard') {
      return res.json({ type: 'dashboard', ...result });
    }

    // Handle excel actions
    if (result.action === 'excel_download') {
      return res.json({ type: 'excel_download', ...result });
    }

    if (result.action === 'excel_upload') {
      return res.json({ type: 'excel_upload', ...result });
    }

    // Handle SQL query
    if (result.action === 'query' && result.sql) {
      const sql = result.sql.trim();
      const upper = sql.toUpperCase();

      // Block destructive ops for non-admins
      if (['DROP', 'TRUNCATE', 'ALTER'].some(k => upper.includes(k))) {
        return res.status(403).json({ error: 'Destructive SQL not allowed' });
      }

      // Role-based write restrictions
      const isWrite = ['INSERT', 'UPDATE', 'DELETE'].some(k => upper.startsWith(k));
      if (isWrite && req.user.role === 'analyst') {
        return res.status(403).json({ error: 'Analysts have read-only access' });
      }
      if (isWrite && req.user.role === 'viewer') {
        return res.status(403).json({ error: 'Viewers have read-only access' });
      }

      let data;
      if (upper.startsWith('SELECT')) {
        data = await db.raw(sql, result.params || []);
        // SQLite returns { rows } 
        const rows = Array.isArray(data) ? data : data;
        await auditLog('user', req.user.id, null, 'PROMPT_QUERY', 'db', { prompt: prompt.substring(0, 100) }, req.ip);
        return res.json({ type: 'data', data: rows, explanation: result.explanation, sql });
      } else {
        await db.raw(sql, result.params || []);
        await auditLog('user', req.user.id, null, 'PROMPT_MUTATE', 'db', { prompt: prompt.substring(0, 100), sql }, req.ip);
        return res.json({ type: 'mutation', message: 'Operation completed successfully', explanation: result.explanation, sql });
      }
    }

    res.json(result);
  } catch (err) {
    console.error('Prompt error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/prompt/dashboard
router.post('/dashboard', authenticate, async (req, res) => {
  const { prompt } = req.body;
  const period = req.body.period || '30d';
  const days = period === '7d' ? 7 : period === '90d' ? 90 : 30;

  const [revenueSummary, topProducts, salesByChannel, inventoryHealth, dailySales] = await Promise.all([
    db('sales').whereRaw(`sold_at >= date('now', '-${days} days')`)
      .select(db.raw('SUM(total_amount) as revenue'), db.raw('COUNT(DISTINCT order_id) as orders'), db.raw('SUM(quantity) as units')).first(),
    db('sales').leftJoin('products', 'sales.product_id', 'products.id')
      .whereRaw(`sales.sold_at >= date('now', '-${days} days')`)
      .groupBy('sales.product_id', 'products.name')
      .select('products.name', db.raw('SUM(sales.total_amount) as revenue'), db.raw('SUM(sales.quantity) as units'))
      .orderBy('revenue', 'desc').limit(5),
    db('sales').whereRaw(`sold_at >= date('now', '-${days} days')`)
      .groupBy('channel').select('channel', db.raw('SUM(total_amount) as revenue'), db.raw('COUNT(*) as orders')),
    db('inventory').join('products', 'inventory.product_id', 'products.id').where('products.is_active', true)
      .select(db.raw('SUM(quantity) as total_units'), db.raw('SUM(CASE WHEN quantity <= reorder_level THEN 1 ELSE 0 END) as low_stock'), db.raw('SUM(CASE WHEN quantity = 0 THEN 1 ELSE 0 END) as out_of_stock')).first(),
    db('sales').whereRaw(`sold_at >= date('now', '-${days} days')`)
      .groupByRaw("date(sold_at)").select(db.raw("date(sold_at) as date"), db.raw('SUM(total_amount) as revenue')).orderBy('date')
  ]);

  res.json({ period, revenue_summary: revenueSummary, top_products: topProducts, sales_by_channel: salesByChannel, inventory_health: inventoryHealth, daily_sales: dailySales });
});

module.exports = router;

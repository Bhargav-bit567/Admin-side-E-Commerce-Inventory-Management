const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate, authorize, auditLog } = require('../middleware/auth');

// GET /api/products
router.get('/', authenticate, async (req, res) => {
  const { category, gender, search, page = 1, limit = 20, is_active } = req.query;
  let query = db('products')
    .leftJoin('categories', 'products.category_id', 'categories.id')
    .select('products.*', 'categories.name as category_name');

  if (is_active !== undefined) query = query.where('products.is_active', is_active === 'true');
  else query = query.where('products.is_active', true);
  if (category) query = query.where('categories.slug', category);
  if (gender) query = query.where('products.gender', gender);
  if (search) query = query.where(b => b.where('products.name', 'like', `%${search}%`).orWhere('products.sku', 'like', `%${search}%`));

  const total = await query.clone().count('products.id as cnt').first();
  const offset = (page - 1) * limit;
  const products = await query.orderBy('products.created_at', 'desc').limit(limit).offset(offset);

  res.json({ data: products, total: total.cnt, page: +page, limit: +limit });
});

// GET /api/products/:id
router.get('/:id', authenticate, async (req, res) => {
  const product = await db('products')
    .leftJoin('categories', 'products.category_id', 'categories.id')
    .select('products.*', 'categories.name as category_name')
    .where('products.id', req.params.id)
    .first();
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const inventory = await db('inventory').where('product_id', req.params.id);
  res.json({ ...product, inventory });
});

// POST /api/products
router.post('/', authenticate, authorize('admin', 'inventory_manager'), async (req, res) => {
  const { sku, name, description, brand, category_id, price, cost_price, gender, color, material, image_url } = req.body;
  if (!sku || !name || !price) return res.status(400).json({ error: 'sku, name, price required' });

  const existing = await db('products').where('sku', sku).first();
  if (existing) return res.status(409).json({ error: 'SKU already exists' });

  const [id] = await db('products').insert({ sku, name, description, brand: brand || 'Nike', category_id, price, cost_price, gender, color, material, image_url });
  const product = await db('products').where('id', id).first();

  await auditLog('user', req.user.id, null, 'CREATE', 'products', { id, sku, name }, req.ip);
  res.status(201).json(product);
});

// PUT /api/products/:id
router.put('/:id', authenticate, authorize('admin', 'inventory_manager'), async (req, res) => {
  const { sku, name, description, brand, category_id, price, cost_price, gender, color, material, image_url, is_active } = req.body;
  const product = await db('products').where('id', req.params.id).first();
  if (!product) return res.status(404).json({ error: 'Product not found' });

  await db('products').where('id', req.params.id).update({ sku, name, description, brand, category_id, price, cost_price, gender, color, material, image_url, is_active, updated_at: new Date().toISOString() });
  const updated = await db('products').where('id', req.params.id).first();

  await auditLog('user', req.user.id, null, 'UPDATE', 'products', { id: req.params.id }, req.ip);
  res.json(updated);
});

// DELETE /api/products/:id
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  const product = await db('products').where('id', req.params.id).first();
  if (!product) return res.status(404).json({ error: 'Product not found' });

  await db('products').where('id', req.params.id).update({ is_active: false, updated_at: new Date().toISOString() });
  await auditLog('user', req.user.id, null, 'DELETE', 'products', { id: req.params.id, sku: product.sku }, req.ip);
  res.json({ message: 'Product deactivated' });
});

// GET /api/products/categories/all
router.get('/categories/all', authenticate, async (req, res) => {
  const cats = await db('categories').select();
  res.json(cats);
});

module.exports = router;

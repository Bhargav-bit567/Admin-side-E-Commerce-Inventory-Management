const express = require('express');
const router = express.Router();
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const db = require('../database');
const { authenticate, authorize, auditLog } = require('../middleware/auth');

const upload = multer({
  dest: './uploads/',
  limits: { fileSize: (parseInt(process.env.MAX_FILE_SIZE_MB) || 10) * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.xlsx', '.xls', '.csv'].includes(ext)) cb(null, true);
    else cb(new Error('Only Excel and CSV files allowed'));
  }
});

// POST /api/excel/upload/inventory
router.post('/upload/inventory', authenticate, authorize('admin', 'inventory_manager'), upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  try {
    const workbook = XLSX.readFile(req.file.path);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet);

    let updated = 0, created = 0, errors = [];

    for (const row of rows) {
      const sku = row['SKU'] || row['sku'];
      const size = row['Size'] || row['size'];
      const quantity = parseInt(row['Quantity'] || row['quantity'] || 0);
      const warehouse = row['Warehouse'] || row['warehouse'] || 'Main Warehouse';

      if (!sku || !size) { errors.push({ row, error: 'Missing SKU or Size' }); continue; }

      const product = await db('products').where('sku', sku).first();
      if (!product) { errors.push({ sku, error: 'Product not found' }); continue; }

      const existing = await db('inventory').where({ product_id: product.id, size, warehouse }).first();
      if (existing) {
        await db('inventory').where('id', existing.id).update({ quantity, updated_at: new Date().toISOString() });
        updated++;
      } else {
        await db('inventory').insert({ product_id: product.id, size, warehouse, quantity, reorder_level: 10 });
        created++;
      }
    }

    fs.unlinkSync(req.file.path);
    await auditLog('user', req.user.id, null, 'EXCEL_UPLOAD_INVENTORY', 'inventory', { updated, created, errors: errors.length }, req.ip);
    res.json({ message: 'Upload complete', updated, created, errors: errors.slice(0, 20) });
  } catch (err) {
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/excel/upload/products
router.post('/upload/products', authenticate, authorize('admin', 'inventory_manager'), upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  try {
    const workbook = XLSX.readFile(req.file.path);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet);

    let updated = 0, created = 0, errors = [];

    for (const row of rows) {
      const sku = row['SKU'] || row['sku'];
      const name = row['Name'] || row['name'];
      const price = parseFloat(row['Price'] || row['price'] || 0);

      if (!sku || !name || !price) { errors.push({ row, error: 'Missing SKU, Name, or Price' }); continue; }

      const catName = row['Category'] || row['category'];
      let category_id = null;
      if (catName) {
        const cat = await db('categories').where('name', catName).first();
        if (cat) category_id = cat.id;
      }

      const existing = await db('products').where('sku', sku).first();
      const data = { sku, name, price, category_id, gender: row['Gender'] || row['gender'], color: row['Color'] || row['color'], description: row['Description'] || row['description'] };

      if (existing) {
        await db('products').where('id', existing.id).update({ ...data, updated_at: new Date().toISOString() });
        updated++;
      } else {
        await db('products').insert({ ...data, brand: 'Nike' });
        created++;
      }
    }

    fs.unlinkSync(req.file.path);
    await auditLog('user', req.user.id, null, 'EXCEL_UPLOAD_PRODUCTS', 'products', { updated, created }, req.ip);
    res.json({ message: 'Upload complete', updated, created, errors: errors.slice(0, 20) });
  } catch (err) {
    if (fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/excel/download/inventory
router.get('/download/inventory', authenticate, async (req, res) => {
  const data = await db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .leftJoin('categories', 'products.category_id', 'categories.id')
    .select(
      'products.sku as SKU',
      'products.name as Name',
      'categories.name as Category',
      'inventory.size as Size',
      'inventory.warehouse as Warehouse',
      'inventory.quantity as Quantity',
      'inventory.reserved_quantity as Reserved',
      'inventory.reorder_level as ReorderLevel'
    )
    .where('products.is_active', true);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Inventory');

  const filename = `nike_inventory_${Date.now()}.xlsx`;
  const filepath = `./uploads/${filename}`;
  XLSX.writeFile(wb, filepath);

  res.download(filepath, filename, () => { if (fs.existsSync(filepath)) fs.unlinkSync(filepath); });
});

// GET /api/excel/download/products
router.get('/download/products', authenticate, async (req, res) => {
  const data = await db('products')
    .leftJoin('categories', 'products.category_id', 'categories.id')
    .select(
      'products.sku as SKU',
      'products.name as Name',
      'categories.name as Category',
      'products.price as Price',
      'products.cost_price as CostPrice',
      'products.gender as Gender',
      'products.color as Color',
      'products.material as Material',
      'products.is_active as Active'
    )
    .where('products.is_active', true);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Products');

  const filename = `nike_products_${Date.now()}.xlsx`;
  const filepath = `./uploads/${filename}`;
  XLSX.writeFile(wb, filepath);

  res.download(filepath, filename, () => { if (fs.existsSync(filepath)) fs.unlinkSync(filepath); });
});

// GET /api/excel/download/sales
router.get('/download/sales', authenticate, authorize('admin', 'analyst'), async (req, res) => {
  const data = await db('sales')
    .leftJoin('products', 'sales.product_id', 'products.id')
    .select(
      'sales.order_id as OrderID',
      'products.sku as SKU',
      'products.name as ProductName',
      'sales.size as Size',
      'sales.quantity as Quantity',
      'sales.unit_price as UnitPrice',
      'sales.total_amount as TotalAmount',
      'sales.channel as Channel',
      'sales.region as Region',
      'sales.customer_segment as Segment',
      'sales.sold_at as SoldAt'
    )
    .orderBy('sales.sold_at', 'desc');

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Sales');

  const filename = `nike_sales_${Date.now()}.xlsx`;
  const filepath = `./uploads/${filename}`;
  XLSX.writeFile(wb, filepath);

  res.download(filepath, filename, () => { if (fs.existsSync(filepath)) fs.unlinkSync(filepath); });
});

module.exports = router;

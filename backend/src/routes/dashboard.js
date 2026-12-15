const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticate } = require('../middleware/auth');

// GET /api/dashboard/overview
router.get('/overview', authenticate, async (req, res) => {
  const [
    totalProducts,
    totalInventoryUnits,
    totalInventoryValue,
    lowStockCount,
    outOfStockCount,
    monthlyRevenue,
    weeklyRevenue,
    totalOrders,
    recentSales
  ] = await Promise.all([
    db('products').where('is_active', true).count('id as cnt').first(),
    db('inventory').join('products', 'inventory.product_id', 'products.id').where('products.is_active', true).sum('inventory.quantity as total').first(),
    db('inventory').join('products', 'inventory.product_id', 'products.id').where('products.is_active', true).select(db.raw('SUM(inventory.quantity * products.price) as val')).first(),
    db('inventory').join('products', 'inventory.product_id', 'products.id').where('products.is_active', true).whereRaw('inventory.quantity <= inventory.reorder_level').count('inventory.id as cnt').first(),
    db('inventory').join('products', 'inventory.product_id', 'products.id').where('products.is_active', true).where('inventory.quantity', 0).count('inventory.id as cnt').first(),
    db('sales').whereRaw("sold_at >= date('now', '-30 days')").sum('total_amount as rev').first(),
    db('sales').whereRaw("sold_at >= date('now', '-7 days')").sum('total_amount as rev').first(),
    db('sales').whereRaw("sold_at >= date('now', '-30 days')").countDistinct('order_id as cnt').first(),
    db('sales').leftJoin('products', 'sales.product_id', 'products.id')
      .select('sales.order_id', 'products.name as product', 'sales.quantity', 'sales.total_amount', 'sales.channel', 'sales.sold_at')
      .orderBy('sales.sold_at', 'desc').limit(10)
  ]);

  res.json({
    kpis: {
      total_products: totalProducts.cnt,
      total_inventory_units: totalInventoryUnits.total || 0,
      total_inventory_value: parseFloat(totalInventoryValue.val || 0).toFixed(2),
      low_stock_alerts: lowStockCount.cnt,
      out_of_stock: outOfStockCount.cnt,
      monthly_revenue: parseFloat(monthlyRevenue.rev || 0).toFixed(2),
      weekly_revenue: parseFloat(weeklyRevenue.rev || 0).toFixed(2),
      monthly_orders: totalOrders.cnt
    },
    recent_sales: recentSales
  });
});

// GET /api/dashboard/inventory-health
router.get('/inventory-health', authenticate, async (req, res) => {
  const byCategory = await db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .leftJoin('categories', 'products.category_id', 'categories.id')
    .where('products.is_active', true)
    .groupBy('categories.name')
    .select('categories.name as category', db.raw('SUM(inventory.quantity) as units'), db.raw('COUNT(DISTINCT inventory.product_id) as products'));

  const byWarehouse = await db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .where('products.is_active', true)
    .groupBy('inventory.warehouse')
    .select('inventory.warehouse', db.raw('SUM(inventory.quantity) as units'));

  const lowStock = await db('inventory')
    .join('products', 'inventory.product_id', 'products.id')
    .where('products.is_active', true)
    .whereRaw('inventory.quantity <= inventory.reorder_level')
    .select('products.name', 'products.sku', 'inventory.size', 'inventory.warehouse', 'inventory.quantity', 'inventory.reorder_level')
    .orderBy('inventory.quantity', 'asc')
    .limit(20);

  res.json({ by_category: byCategory, by_warehouse: byWarehouse, low_stock_items: lowStock });
});

// GET /api/dashboard/sales-performance
router.get('/sales-performance', authenticate, async (req, res) => {
  const { period = '30' } = req.query;
  const days = parseInt(period);

  const [byChannel, byRegion, topProducts, monthlySales] = await Promise.all([
    db('sales').whereRaw(`sold_at >= date('now', '-${days} days')`).groupBy('channel').select('channel', db.raw('SUM(total_amount) as revenue'), db.raw('COUNT(*) as orders')),
    db('sales').whereRaw(`sold_at >= date('now', '-${days} days')`).groupBy('region').select('region', db.raw('SUM(total_amount) as revenue')).orderBy('revenue', 'desc'),
    db('sales').leftJoin('products', 'sales.product_id', 'products.id')
      .whereRaw(`sales.sold_at >= date('now', '-${days} days')`)
      .groupBy('sales.product_id', 'products.name', 'products.sku')
      .select('products.name', 'products.sku', db.raw('SUM(sales.total_amount) as revenue'), db.raw('SUM(sales.quantity) as units'))
      .orderBy('revenue', 'desc').limit(10),
    db('sales').whereRaw(`sold_at >= date('now', '-${days} days')`)
      .groupByRaw("strftime('%Y-%m', sold_at)").select(db.raw("strftime('%Y-%m', sold_at) as month"), db.raw('SUM(total_amount) as revenue'), db.raw('COUNT(DISTINCT order_id) as orders')).orderBy('month')
  ]);

  res.json({ period: `${days}d`, by_channel: byChannel, by_region: byRegion, top_products: topProducts, monthly_trend: monthlySales });
});

module.exports = router;

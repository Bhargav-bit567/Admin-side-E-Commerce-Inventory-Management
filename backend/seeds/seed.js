require('dotenv').config();
const db = require('../src/database');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const categories = [
  { name: 'Running', slug: 'running', description: 'Performance running shoes and apparel' },
  { name: 'Basketball', slug: 'basketball', description: 'Basketball shoes and gear' },
  { name: 'Training', slug: 'training', description: 'Cross-training and gym gear' },
  { name: 'Lifestyle', slug: 'lifestyle', description: 'Casual and lifestyle footwear' },
  { name: 'Football', slug: 'football', description: 'Football boots and kit' },
  { name: 'Sportswear', slug: 'sportswear', description: 'Apparel and accessories' }
];

const products = [
  { sku: 'NK-AF1-WHT-10', name: 'Nike Air Force 1 \'07', category: 'Lifestyle', price: 110.00, cost_price: 45.00, gender: 'Unisex', color: 'White', material: 'Leather', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/air-force-1.jpg' },
  { sku: 'NK-AM270-BLK-9', name: 'Nike Air Max 270', category: 'Lifestyle', price: 150.00, cost_price: 62.00, gender: 'Men', color: 'Black/White', material: 'Mesh', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/air-max-270.jpg' },
  { sku: 'NK-RN5-GRY-8', name: 'Nike React Infinity Run 5', category: 'Running', price: 160.00, cost_price: 68.00, gender: 'Men', color: 'Grey/Orange', material: 'Flyknit', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/react-infinity.jpg' },
  { sku: 'NK-PG6-BLU-10', name: 'Nike PG 6', category: 'Basketball', price: 110.00, cost_price: 46.00, gender: 'Men', color: 'Blue/White', material: 'Synthetic', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/pg6.jpg' },
  { sku: 'NK-MD2-BLK-9', name: 'Nike Metcon Dualversion 2', category: 'Training', price: 130.00, cost_price: 54.00, gender: 'Men', color: 'Black', material: 'Rubber/Mesh', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/metcon.jpg' },
  { sku: 'NK-MB2-WHT-11', name: 'Nike Mercurial Superfly 9', category: 'Football', price: 275.00, cost_price: 110.00, gender: 'Men', color: 'White/Gold', material: 'Flyknit', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/mercurial.jpg' },
  { sku: 'NK-ZPX-PNK-7', name: 'Nike Zoom Pegasus 40 Women', category: 'Running', price: 130.00, cost_price: 55.00, gender: 'Women', color: 'Pink/White', material: 'Mesh', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/pegasus.jpg' },
  { sku: 'NK-DRY-TST-M', name: 'Nike Dri-FIT Training T-Shirt', category: 'Sportswear', price: 35.00, cost_price: 12.00, gender: 'Men', color: 'Navy', material: 'Polyester', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/dri-fit-tee.jpg' },
  { sku: 'NK-ACG-JKT-L', name: 'Nike ACG Storm-FIT Jacket', category: 'Sportswear', price: 220.00, cost_price: 88.00, gender: 'Unisex', color: 'Black', material: 'Storm-FIT', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/acg-jacket.jpg' },
  { sku: 'NK-KD16-RED-10', name: 'Nike KD16 "Fire"', category: 'Basketball', price: 160.00, cost_price: 66.00, gender: 'Men', color: 'Red/Black', material: 'Mesh/Foam', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/kd16.jpg' },
  { sku: 'NK-AM90-GRN-9', name: 'Nike Air Max 90', category: 'Lifestyle', price: 130.00, cost_price: 54.00, gender: 'Unisex', color: 'Green/White', material: 'Leather/Mesh', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/air-max-90.jpg' },
  { sku: 'NK-FR3-YLW-8', name: 'Nike Free Run 5.0', category: 'Running', price: 100.00, cost_price: 42.00, gender: 'Women', color: 'Yellow/Black', material: 'Flyknit', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/free-run.jpg' },
  { sku: 'NK-SB-DK-BRN-9', name: 'Nike SB Dunk Low Pro', category: 'Lifestyle', price: 100.00, cost_price: 42.00, gender: 'Unisex', color: 'Brown/White', material: 'Suede', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/sb-dunk.jpg' },
  { sku: 'NK-JDN1-BLK-10', name: 'Jordan 1 Retro High OG', category: 'Basketball', price: 180.00, cost_price: 72.00, gender: 'Men', color: 'Black/Red', material: 'Leather', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/jordan1.jpg' },
  { sku: 'NK-AV3-TRQ-7', name: 'Nike Air Vapormax 3', category: 'Running', price: 190.00, cost_price: 78.00, gender: 'Women', color: 'Turquoise', material: 'Flyknit', image_url: 'https://static.nike.com/a/images/t_PDP_1280_v1/vapormax.jpg' }
];

const sizes = {
  footwear: ['6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', '10.5', '11', '11.5', '12'],
  apparel: ['XS', 'S', 'M', 'L', 'XL', 'XXL']
};

const channels = ['online', 'retail', 'direct'];
const regions = ['North', 'South', 'East', 'West', 'Central'];
const segments = ['Premium', 'Mid-Market', 'Value'];

function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function seed() {
  console.log('🌱 Seeding database...');

  // Categories
  for (const cat of categories) {
    const exists = await db('categories').where('slug', cat.slug).first();
    if (!exists) await db('categories').insert(cat);
  }
  console.log('  ✓ categories');

  // Users
  const users = [
    { name: 'Nike Admin', email: 'admin@nike-ims.com', password: 'Admin@1234', role: 'admin' },
    { name: 'Inventory Manager', email: 'inventory@nike-ims.com', password: 'Manager@1234', role: 'inventory_manager' },
    { name: 'Sales Analyst', email: 'analyst@nike-ims.com', password: 'Analyst@1234', role: 'analyst' },
    { name: 'Viewer User', email: 'viewer@nike-ims.com', password: 'Viewer@1234', role: 'viewer' }
  ];

  for (const u of users) {
    const exists = await db('users').where('email', u.email).first();
    if (!exists) {
      const hash = await bcrypt.hash(u.password, 10);
      await db('users').insert({ name: u.name, email: u.email, password_hash: hash, role: u.role });
    }
  }
  console.log('  ✓ users');

  // Agent tokens
  const agentTokens = [
    { name: 'Read-Only Agent', token: 'agent_ro_' + uuidv4().replace(/-/g, ''), role: 'agent_read' },
    { name: 'Write Agent', token: 'agent_rw_' + uuidv4().replace(/-/g, ''), role: 'agent_write' },
    { name: 'Admin Agent', token: 'agent_adm_' + uuidv4().replace(/-/g, ''), role: 'agent_admin' }
  ];

  for (const at of agentTokens) {
    const exists = await db('agent_tokens').where('name', at.name).first();
    if (!exists) await db('agent_tokens').insert(at);
  }

  const tokens = await db('agent_tokens').select('name', 'token');
  console.log('  ✓ agent_tokens');
  tokens.forEach(t => console.log(`      ${t.name}: ${t.token}`));

  // Products
  const catMap = {};
  const cats = await db('categories').select();
  cats.forEach(c => { catMap[c.name] = c.id; });

  for (const p of products) {
    const exists = await db('products').where('sku', p.sku).first();
    if (!exists) {
      await db('products').insert({
        sku: p.sku, name: p.name, description: `Premium ${p.name} from Nike.`,
        brand: 'Nike', category_id: catMap[p.category],
        price: p.price, cost_price: p.cost_price,
        gender: p.gender, color: p.color, material: p.material,
        image_url: p.image_url
      });
    }
  }
  console.log('  ✓ products');

  // Inventory
  const allProducts = await db('products').select();
  const warehouses = ['Main Warehouse', 'East Hub', 'West Hub'];

  for (const prod of allProducts) {
    const isApparel = prod.name.includes('Shirt') || prod.name.includes('Jacket');
    const sizeList = isApparel ? sizes.apparel : sizes.footwear;

    for (const size of sizeList) {
      for (const warehouse of warehouses) {
        const exists = await db('inventory').where({ product_id: prod.id, size, warehouse }).first();
        if (!exists) {
          await db('inventory').insert({
            product_id: prod.id,
            size,
            warehouse,
            quantity: randomBetween(5, 150),
            reserved_quantity: randomBetween(0, 10),
            reorder_level: 10
          });
        }
      }
    }
  }
  console.log('  ✓ inventory');

  // Sales (last 180 days)
  const existingSales = await db('sales').count('id as cnt').first();
  if (existingSales.cnt < 100) {
    const now = new Date();
    const salesData = [];

    for (let i = 0; i < 500; i++) {
      const prod = randomChoice(allProducts);
      const isApparel = prod.name.includes('Shirt') || prod.name.includes('Jacket');
      const sizeList = isApparel ? sizes.apparel : sizes.footwear;
      const qty = randomBetween(1, 5);
      const daysAgo = randomBetween(0, 180);
      const soldAt = new Date(now - daysAgo * 86400000);

      salesData.push({
        order_id: 'ORD-' + uuidv4().split('-')[0].toUpperCase(),
        product_id: prod.id,
        size: randomChoice(sizeList),
        quantity: qty,
        unit_price: prod.price,
        total_amount: parseFloat((qty * prod.price).toFixed(2)),
        channel: randomChoice(channels),
        region: randomChoice(regions),
        customer_segment: randomChoice(segments),
        sold_at: soldAt.toISOString()
      });
    }

    for (let i = 0; i < salesData.length; i += 50) {
      await db('sales').insert(salesData.slice(i, i + 50));
    }
    console.log('  ✓ sales (500 records)');
  }

  console.log('\n✅ Seed complete!');
  console.log('\n📋 Test Credentials:');
  users.forEach(u => console.log(`   ${u.role.padEnd(20)} | ${u.email.padEnd(30)} | ${u.password}`));
  console.log('\n🤖 Agent Tokens saved above.');

  await db.destroy();
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});

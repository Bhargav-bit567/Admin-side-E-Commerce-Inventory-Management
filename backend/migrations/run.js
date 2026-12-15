require('dotenv').config();
const db = require('../src/database');

async function runMigrations() {
  console.log('Running migrations...');

  // Users table
  await db.schema.hasTable('users').then(async exists => {
    if (!exists) {
      await db.schema.createTable('users', t => {
        t.increments('id').primary();
        t.string('name').notNullable();
        t.string('email').unique().notNullable();
        t.string('password_hash').notNullable();
        t.enum('role', ['admin', 'inventory_manager', 'analyst', 'viewer']).defaultTo('viewer');
        t.boolean('is_active').defaultTo(true);
        t.timestamps(true, true);
      });
      console.log('  ✓ users');
    }
  });

  // Agent tokens table
  await db.schema.hasTable('agent_tokens').then(async exists => {
    if (!exists) {
      await db.schema.createTable('agent_tokens', t => {
        t.increments('id').primary();
        t.string('name').notNullable();
        t.string('token').unique().notNullable();
        t.enum('role', ['agent_read', 'agent_write', 'agent_admin']).defaultTo('agent_read');
        t.boolean('is_active').defaultTo(true);
        t.timestamp('expires_at').nullable();
        t.integer('user_id').references('id').inTable('users').onDelete('SET NULL');
        t.timestamps(true, true);
      });
      console.log('  ✓ agent_tokens');
    }
  });

  // Categories
  await db.schema.hasTable('categories').then(async exists => {
    if (!exists) {
      await db.schema.createTable('categories', t => {
        t.increments('id').primary();
        t.string('name').unique().notNullable();
        t.string('slug').unique().notNullable();
        t.text('description').nullable();
        t.timestamps(true, true);
      });
      console.log('  ✓ categories');
    }
  });

  // Products table
  await db.schema.hasTable('products').then(async exists => {
    if (!exists) {
      await db.schema.createTable('products', t => {
        t.increments('id').primary();
        t.string('sku').unique().notNullable();
        t.string('name').notNullable();
        t.text('description').nullable();
        t.string('brand').defaultTo('Nike');
        t.integer('category_id').references('id').inTable('categories').onDelete('SET NULL');
        t.decimal('price', 10, 2).notNullable();
        t.decimal('cost_price', 10, 2).nullable();
        t.string('gender').nullable();
        t.string('color').nullable();
        t.string('material').nullable();
        t.string('image_url').nullable();
        t.boolean('is_active').defaultTo(true);
        t.timestamps(true, true);
      });
      console.log('  ✓ products');
    }
  });

  // Inventory table
  await db.schema.hasTable('inventory').then(async exists => {
    if (!exists) {
      await db.schema.createTable('inventory', t => {
        t.increments('id').primary();
        t.integer('product_id').references('id').inTable('products').onDelete('CASCADE').notNullable();
        t.string('size').notNullable();
        t.string('warehouse').defaultTo('Main Warehouse');
        t.integer('quantity').defaultTo(0);
        t.integer('reserved_quantity').defaultTo(0);
        t.integer('reorder_level').defaultTo(10);
        t.timestamps(true, true);
        t.unique(['product_id', 'size', 'warehouse']);
      });
      console.log('  ✓ inventory');
    }
  });

  // Sales table
  await db.schema.hasTable('sales').then(async exists => {
    if (!exists) {
      await db.schema.createTable('sales', t => {
        t.increments('id').primary();
        t.string('order_id').unique().notNullable();
        t.integer('product_id').references('id').inTable('products').onDelete('SET NULL');
        t.string('size').notNullable();
        t.integer('quantity').notNullable();
        t.decimal('unit_price', 10, 2).notNullable();
        t.decimal('total_amount', 10, 2).notNullable();
        t.string('channel').defaultTo('direct'); // direct, retail, online
        t.string('region').nullable();
        t.string('customer_segment').nullable();
        t.timestamp('sold_at').notNullable();
        t.timestamps(true, true);
      });
      console.log('  ✓ sales');
    }
  });

  // Audit log
  await db.schema.hasTable('audit_logs').then(async exists => {
    if (!exists) {
      await db.schema.createTable('audit_logs', t => {
        t.increments('id').primary();
        t.string('actor_type').defaultTo('user'); // user | agent
        t.integer('user_id').nullable();
        t.string('agent_name').nullable();
        t.string('action').notNullable();
        t.string('resource').notNullable();
        t.text('details').nullable();
        t.string('ip_address').nullable();
        t.timestamps(true, true);
      });
      console.log('  ✓ audit_logs');
    }
  });

  console.log('Migrations complete ✓');
  await db.destroy();
}

runMigrations().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});

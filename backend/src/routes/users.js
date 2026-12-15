const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../database');
const { authenticate, authorize, auditLog } = require('../middleware/auth');

// GET /api/users
router.get('/', authenticate, authorize('admin'), async (req, res) => {
  const users = await db('users').select('id', 'name', 'email', 'role', 'is_active', 'created_at');
  res.json(users);
});

// POST /api/users
router.post('/', authenticate, authorize('admin'), async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password || !role) return res.status(400).json({ error: 'All fields required' });

  const validRoles = ['admin', 'inventory_manager', 'analyst', 'viewer'];
  if (!validRoles.includes(role)) return res.status(400).json({ error: 'Invalid role' });

  const existing = await db('users').where('email', email).first();
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  const hash = await bcrypt.hash(password, 10);
  const [id] = await db('users').insert({ name, email, password_hash: hash, role });
  await auditLog('user', req.user.id, null, 'CREATE_USER', 'users', { id, email, role }, req.ip);
  res.status(201).json({ id, name, email, role });
});

// PUT /api/users/:id
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
  const { name, role, is_active, password } = req.body;
  const updates = {};
  if (name) updates.name = name;
  if (role) updates.role = role;
  if (is_active !== undefined) updates.is_active = is_active;
  if (password) updates.password_hash = await bcrypt.hash(password, 10);
  updates.updated_at = new Date().toISOString();

  await db('users').where('id', req.params.id).update(updates);
  await auditLog('user', req.user.id, null, 'UPDATE_USER', 'users', { id: req.params.id }, req.ip);
  res.json({ message: 'User updated' });
});

// GET /api/users/audit-logs
router.get('/audit-logs', authenticate, authorize('admin'), async (req, res) => {
  const logs = await db('audit_logs').orderBy('created_at', 'desc').limit(100);
  res.json(logs);
});

module.exports = router;

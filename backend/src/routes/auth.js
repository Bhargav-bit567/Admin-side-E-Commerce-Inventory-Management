const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../database');
const { authenticate, authorize, auditLog } = require('../middleware/auth');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const user = await db('users').where({ email }).first();
  if (!user || !user.is_active) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'secret',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  await auditLog('user', user.id, null, 'LOGIN', 'auth', null, req.ip);

  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

// POST /api/auth/agent/login — issue or retrieve agent token
router.post('/agent/login', authenticate, authorize('admin'), async (req, res) => {
  const { name, role = 'agent_read', expires_in_days } = req.body;
  if (!name) return res.status(400).json({ error: 'Agent name required' });

  const token = 'agent_' + uuidv4().replace(/-/g, '');
  const expires_at = expires_in_days
    ? new Date(Date.now() + expires_in_days * 86400000).toISOString()
    : null;

  const [id] = await db('agent_tokens').insert({
    name, token, role, expires_at, user_id: req.user.id
  });

  await auditLog('user', req.user.id, null, 'CREATE_AGENT_TOKEN', 'agent_tokens', { name, role }, req.ip);

  res.status(201).json({ id, name, token, role, expires_at });
});

// GET /api/auth/agent/tokens
router.get('/agent/tokens', authenticate, authorize('admin'), async (req, res) => {
  const tokens = await db('agent_tokens').select('id', 'name', 'role', 'is_active', 'expires_at', 'created_at');
  res.json(tokens);
});

// DELETE /api/auth/agent/tokens/:id
router.delete('/agent/tokens/:id', authenticate, authorize('admin'), async (req, res) => {
  await db('agent_tokens').where('id', req.params.id).update({ is_active: false });
  res.json({ message: 'Token revoked' });
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res) => {
  res.json({ id: req.user.id, name: req.user.name, email: req.user.email, role: req.user.role });
});

module.exports = router;

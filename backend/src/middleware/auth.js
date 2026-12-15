const jwt = require('jsonwebtoken');
const db = require('../database');

// Human user authentication
const authenticate = async (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret');
    const user = await db('users').where({ id: decoded.id, is_active: true }).first();
    if (!user) return res.status(401).json({ error: 'User not found or inactive' });
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// Agent authentication via API key token
const authenticateAgent = async (req, res, next) => {
  const apiKey = req.headers['x-agent-token'] || req.headers['x-api-key'] ||
                 req.query.api_key;

  if (!apiKey) {
    return res.status(401).json({ error: 'Agent token required (X-Agent-Token header)' });
  }

  const agent = await db('agent_tokens')
    .where({ token: apiKey, is_active: true })
    .first();

  if (!agent) {
    return res.status(401).json({ error: 'Invalid or inactive agent token' });
  }

  if (agent.expires_at && new Date(agent.expires_at) < new Date()) {
    return res.status(401).json({ error: 'Agent token expired' });
  }

  req.agent = agent;
  next();
};

// Role-based authorization for humans
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required roles: ${roles.join(', ')}. Your role: ${req.user.role}`
      });
    }
    next();
  };
};

// Role-based authorization for agents
const authorizeAgent = (...roles) => {
  return (req, res, next) => {
    if (!req.agent) return res.status(401).json({ error: 'Not authenticated as agent' });
    if (!roles.includes(req.agent.role)) {
      return res.status(403).json({
        error: `Agent access denied. Required roles: ${roles.join(', ')}. Agent role: ${req.agent.role}`
      });
    }
    next();
  };
};

// Audit log helper
const auditLog = async (actorType, actorId, actorName, action, resource, details, ip) => {
  try {
    await db('audit_logs').insert({
      actor_type: actorType,
      user_id: actorType === 'user' ? actorId : null,
      agent_name: actorType === 'agent' ? actorName : null,
      action,
      resource,
      details: typeof details === 'object' ? JSON.stringify(details) : details,
      ip_address: ip
    });
  } catch (e) {
    console.error('Audit log error:', e.message);
  }
};

module.exports = { authenticate, authenticateAgent, authorize, authorizeAgent, auditLog };

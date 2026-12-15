import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getAgentTokens, createAgentToken, revokeAgentToken } from '../services/api';
import { Plus, Copy, Trash2, Bot, Shield, X, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const roleColors = { agent_read: 'badge-green', agent_write: 'badge-blue', agent_admin: 'badge-red' };

function TokenModal({ onClose, onSave }) {
  const [form, setForm] = useState({ name: '', role: 'agent_read', expires_in_days: '' });
  const handleSubmit = (e) => { e.preventDefault(); onSave(form); };
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md">
        <div className="flex justify-between mb-4"><h3 className="font-bold">Create Agent Token</h3><button onClick={onClose}><X size={18} /></button></div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><label className="label">Agent Name *</label><input className="input" value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g., Inventory Bot" required /></div>
          <div><label className="label">Role *</label>
            <select className="input" value={form.role} onChange={e => setForm({...form, role: e.target.value})}>
              <option value="agent_read">agent_read — Read-only access</option>
              <option value="agent_write">agent_write — Read + inventory updates</option>
              <option value="agent_admin">agent_admin — Full access</option>
            </select>
          </div>
          <div><label className="label">Expires in (days, optional)</label><input type="number" className="input" value={form.expires_in_days} onChange={e => setForm({...form, expires_in_days: e.target.value})} placeholder="Leave blank for no expiry" min={1} /></div>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1">Create Token</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  return (
    <button onClick={copy} className="text-gray-400 hover:text-black ml-2 flex-shrink-0">
      {copied ? <CheckCircle size={14} className="text-green-500" /> : <Copy size={14} />}
    </button>
  );
}

export default function AgentPage() {
  const qc = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [newToken, setNewToken] = useState(null);

  const { data: tokens } = useQuery({ queryKey: ['agent-tokens'], queryFn: () => getAgentTokens().then(r => r.data) });

  const createMut = useMutation({
    mutationFn: (d) => createAgentToken(d),
    onSuccess: (r) => { qc.invalidateQueries(['agent-tokens']); setShowModal(false); setNewToken(r.data); toast.success('Token created!'); },
    onError: (e) => toast.error(e.response?.data?.error || 'Error')
  });

  const revokeMut = useMutation({
    mutationFn: (id) => revokeAgentToken(id),
    onSuccess: () => { qc.invalidateQueries(['agent-tokens']); toast.success('Token revoked'); },
    onError: () => toast.error('Error')
  });

  const BACKEND = window.location.origin.replace(':3000', ':4000');

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div><h1 className="text-2xl font-bold">AI Agent Management</h1><p className="text-gray-500 text-sm">Manage agent tokens, RBAC, and agentic API endpoints</p></div>
        <button className="btn-primary flex items-center gap-2" onClick={() => setShowModal(true)}><Plus size={16} />Create Token</button>
      </div>

      {/* New token reveal */}
      {newToken && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-semibold text-green-800 flex items-center gap-2"><CheckCircle size={16} />Token Created — Copy now, it won't be shown again</p>
              <div className="flex items-center gap-2 mt-2 bg-white border border-green-200 rounded-lg px-3 py-2 font-mono text-sm">
                {newToken.token}
                <CopyButton text={newToken.token} />
              </div>
            </div>
            <button onClick={() => setNewToken(null)} className="text-gray-400 hover:text-black"><X size={16} /></button>
          </div>
        </div>
      )}

      {/* API Reference */}
      <div className="card">
        <h2 className="font-semibold mb-4 flex items-center gap-2"><Bot size={18} />Agent API Endpoints</h2>
        <div className="space-y-3 text-sm">
          {[
            { method: 'GET', path: '/api/agent/catalog', desc: 'Full product catalog', auth: 'agent_read+' },
            { method: 'GET', path: '/api/agent/inventory', desc: 'Inventory levels (filterable)', auth: 'agent_read+' },
            { method: 'GET', path: '/api/agent/inventory/summary', desc: 'Inventory health summary', auth: 'agent_read+' },
            { method: 'GET', path: '/api/agent/products/:sku', desc: 'Product detail by SKU', auth: 'agent_read+' },
            { method: 'GET', path: '/api/agent/sales', desc: 'Sales data', auth: 'agent_read+' },
            { method: 'GET', path: '/api/agent/sales/summary', desc: 'Sales aggregates', auth: 'agent_read+' },
            { method: 'POST', path: '/api/agent/inventory/update', desc: 'Update inventory qty', auth: 'agent_write+' },
            { method: 'GET', path: '/api/agent/schema', desc: 'Data schema for LLMs', auth: 'agent_read+' },
            { method: 'GET', path: '/api/agent/health', desc: 'Agent health check', auth: 'any' }
          ].map(e => (
            <div key={e.path} className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
              <span className={`badge font-mono text-xs flex-shrink-0 ${e.method === 'GET' ? 'badge-green' : 'badge-blue'}`}>{e.method}</span>
              <code className="font-mono text-xs text-gray-700 flex-1">{e.path}</code>
              <span className="text-xs text-gray-500 flex-1">{e.desc}</span>
              <span className="badge badge-gray text-xs">{e.auth}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 p-3 bg-gray-900 rounded-lg">
          <p className="text-xs text-gray-400 mb-1">Example curl:</p>
          <code className="text-xs text-green-400 block font-mono whitespace-pre-wrap">{`curl ${BACKEND}/api/agent/catalog \\
  -H "X-Agent-Token: YOUR_TOKEN"`}</code>
        </div>
      </div>

      {/* MCP Info */}
      <div className="card">
        <h2 className="font-semibold mb-4 flex items-center gap-2"><Shield size={18} />MCP Server</h2>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="bg-gray-50 rounded-lg p-3">
            <p className="font-medium">HTTP Endpoint</p>
            <code className="text-xs font-mono text-gray-600">http://localhost:4001/mcp</code>
            <p className="text-xs text-gray-400 mt-1">Auth: X-API-Key header</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-3">
            <p className="font-medium">Available Tools</p>
            <p className="text-xs text-gray-600">get_catalog, get_inventory, get_product_detail, get_sales, update_inventory, get_dashboard +4 more</p>
          </div>
        </div>
      </div>

      {/* Token List */}
      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b font-semibold">Agent Tokens</div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b"><tr>
            {['Name','Role','Status','Expires','Created',''].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>)}
          </tr></thead>
          <tbody className="divide-y divide-gray-50">
            {(tokens || []).map(t => (
              <tr key={t.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">{t.name}</td>
                <td className="px-4 py-3"><span className={`badge ${roleColors[t.role]}`}>{t.role}</span></td>
                <td className="px-4 py-3"><span className={t.is_active ? 'badge-green' : 'badge-red'}>{t.is_active ? 'Active' : 'Revoked'}</span></td>
                <td className="px-4 py-3 text-gray-400 text-xs">{t.expires_at ? new Date(t.expires_at).toLocaleDateString() : 'Never'}</td>
                <td className="px-4 py-3 text-gray-400 text-xs">{new Date(t.created_at).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  {t.is_active && <button onClick={() => { if(confirm('Revoke token?')) revokeMut.mutate(t.id); }} className="text-gray-400 hover:text-red-600"><Trash2 size={15} /></button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && <TokenModal onClose={() => setShowModal(false)} onSave={(d) => createMut.mutate(d)} />}
    </div>
  );
}

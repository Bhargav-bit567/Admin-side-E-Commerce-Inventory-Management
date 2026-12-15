import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getUsers, createUser, updateUser, getAuditLogs } from '../services/api';
import { Plus, Edit2, Shield, X } from 'lucide-react';
import toast from 'react-hot-toast';

const ROLES = ['admin', 'inventory_manager', 'analyst', 'viewer'];
const roleColors = { admin: 'badge-red', inventory_manager: 'badge-blue', analyst: 'badge-green', viewer: 'badge-gray' };

function UserModal({ user, onClose, onSave }) {
  const isEdit = !!user?.id;
  const [form, setForm] = useState(user || { name: '', email: '', password: '', role: 'viewer' });
  const handleSubmit = (e) => { e.preventDefault(); onSave(form); };
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md">
        <div className="flex justify-between mb-4"><h3 className="font-bold">{isEdit ? 'Edit User' : 'Add User'}</h3><button onClick={onClose}><X size={18} /></button></div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div><label className="label">Name *</label><input className="input" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required /></div>
          <div><label className="label">Email *</label><input type="email" className="input" value={form.email} onChange={e => setForm({...form, email: e.target.value})} required /></div>
          {!isEdit && <div><label className="label">Password *</label><input type="password" className="input" value={form.password} onChange={e => setForm({...form, password: e.target.value})} required /></div>}
          <div><label className="label">Role *</label>
            <select className="input" value={form.role} onChange={e => setForm({...form, role: e.target.value})}>
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          {isEdit && <div className="flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={e => setForm({...form, is_active: e.target.checked})} /><label className="text-sm">Active</label></div>}
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" className="btn-primary flex-1">Save</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function UsersPage() {
  const qc = useQueryClient();
  const [modal, setModal] = useState(null);
  const [tab, setTab] = useState('users');

  const { data: users } = useQuery({ queryKey: ['users'], queryFn: () => getUsers().then(r => r.data) });
  const { data: logs } = useQuery({ queryKey: ['audit-logs'], queryFn: () => getAuditLogs().then(r => r.data), enabled: tab === 'audit' });

  const saveMut = useMutation({
    mutationFn: (d) => d.id ? updateUser(d.id, d) : createUser(d),
    onSuccess: () => { qc.invalidateQueries(['users']); setModal(null); toast.success('Saved!'); },
    onError: (e) => toast.error(e.response?.data?.error || 'Error')
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div><h1 className="text-2xl font-bold">Users & RBAC</h1><p className="text-gray-500 text-sm">Manage admin users and roles</p></div>
        <button className="btn-primary flex items-center gap-2" onClick={() => setModal({})}><Plus size={16} />Add User</button>
      </div>

      <div className="flex gap-2 border-b">
        {['users', 'audit'].map(t => (
          <button key={t} onClick={() => setTab(t)} className={`pb-3 px-1 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${tab === t ? 'border-black text-black' : 'border-transparent text-gray-500 hover:text-black'}`}>{t === 'audit' ? 'Audit Log' : 'Users'}</button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b"><tr>
              {['Name','Email','Role','Status','Created',''].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {(users || []).map(u => (
                <tr key={u.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{u.name}</td>
                  <td className="px-4 py-3 text-gray-500">{u.email}</td>
                  <td className="px-4 py-3"><span className={`badge ${roleColors[u.role]}`}>{u.role}</span></td>
                  <td className="px-4 py-3"><span className={u.is_active ? 'badge-green' : 'badge-red'}>{u.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3"><button onClick={() => setModal(u)} className="text-gray-400 hover:text-black"><Edit2 size={15} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'audit' && (
        <div className="card p-0 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b"><tr>
              {['Actor','Type','Action','Resource','Details','IP','Time'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {(logs || []).map(l => (
                <tr key={l.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">{l.user_id || l.agent_name || '—'}</td>
                  <td className="px-4 py-3"><span className={l.actor_type === 'agent' ? 'badge-blue' : 'badge-gray'}>{l.actor_type}</span></td>
                  <td className="px-4 py-3 font-mono text-xs">{l.action}</td>
                  <td className="px-4 py-3 text-gray-500">{l.resource}</td>
                  <td className="px-4 py-3 text-xs text-gray-400 max-w-xs truncate">{l.details}</td>
                  <td className="px-4 py-3 text-xs text-gray-400">{l.ip_address}</td>
                  <td className="px-4 py-3 text-xs text-gray-400">{new Date(l.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal !== null && <UserModal user={modal.id ? modal : null} onClose={() => setModal(null)} onSave={(d) => saveMut.mutate(modal.id ? { ...d, id: modal.id } : d)} />}
    </div>
  );
}

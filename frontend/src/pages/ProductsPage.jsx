import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getProducts, createProduct, updateProduct, deleteProduct, getCategories } from '../services/api';
import { Plus, Edit2, Trash2, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

function ProductModal({ product, categories, onClose, onSave }) {
  const [form, setForm] = useState(product || { sku: '', name: '', price: '', cost_price: '', category_id: '', gender: '', color: '', material: '', description: '' });
  const handleSubmit = (e) => { e.preventDefault(); onSave(form); };
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-6 border-b">
          <h2 className="font-bold text-lg">{product ? 'Edit Product' : 'Add Product'}</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">SKU *</label><input className="input" value={form.sku} onChange={e => setForm({...form, sku: e.target.value})} required /></div>
            <div><label className="label">Price *</label><input type="number" step="0.01" className="input" value={form.price} onChange={e => setForm({...form, price: e.target.value})} required /></div>
          </div>
          <div><label className="label">Name *</label><input className="input" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Cost Price</label><input type="number" step="0.01" className="input" value={form.cost_price} onChange={e => setForm({...form, cost_price: e.target.value})} /></div>
            <div><label className="label">Category</label>
              <select className="input" value={form.category_id} onChange={e => setForm({...form, category_id: e.target.value})}>
                <option value="">Select...</option>
                {categories?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Gender</label>
              <select className="input" value={form.gender} onChange={e => setForm({...form, gender: e.target.value})}>
                <option value="">Select...</option>
                {['Men','Women','Unisex'].map(g => <option key={g}>{g}</option>)}
              </select>
            </div>
            <div><label className="label">Color</label><input className="input" value={form.color} onChange={e => setForm({...form, color: e.target.value})} /></div>
          </div>
          <div><label className="label">Material</label><input className="input" value={form.material} onChange={e => setForm({...form, material: e.target.value})} /></div>
          <div><label className="label">Description</label><textarea className="input h-20" value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Product</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({ queryKey: ['products', search, page], queryFn: () => getProducts({ search, page, limit: 20 }).then(r => r.data) });
  const { data: cats } = useQuery({ queryKey: ['categories'], queryFn: () => getCategories().then(r => r.data) });

  const createMut = useMutation({
    mutationFn: (d) => d.id ? updateProduct(d.id, d) : createProduct(d),
    onSuccess: () => { qc.invalidateQueries(['products']); setModal(null); toast.success('Saved!'); },
    onError: (e) => toast.error(e.response?.data?.error || 'Error')
  });

  const deleteMut = useMutation({
    mutationFn: (id) => deleteProduct(id),
    onSuccess: () => { qc.invalidateQueries(['products']); toast.success('Product deactivated'); },
    onError: () => toast.error('Error deleting')
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div><h1 className="text-2xl font-bold">Products</h1><p className="text-gray-500 text-sm">Manage Nike product catalog</p></div>
        {can('write') && <button className="btn-primary flex items-center gap-2" onClick={() => setModal({})}><Plus size={16} />Add Product</button>}
      </div>

      <div className="card p-4">
        <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="input pl-9" placeholder="Search by name or SKU..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b"><tr>
            {['SKU','Name','Category','Price','Cost','Gender','Color','Status',''].map(h => (
              <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
            ))}
          </tr></thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? <tr><td colSpan={9} className="text-center py-8 text-gray-400">Loading...</td></tr> :
              (data?.data || []).map(p => (
                <tr key={p.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-600">{p.sku}</td>
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3 text-gray-500">{p.category_name || '—'}</td>
                  <td className="px-4 py-3 font-semibold">${p.price}</td>
                  <td className="px-4 py-3 text-gray-500">{p.cost_price ? `$${p.cost_price}` : '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{p.gender || '—'}</td>
                  <td className="px-4 py-3 text-gray-500">{p.color || '—'}</td>
                  <td className="px-4 py-3"><span className={p.is_active ? 'badge-green' : 'badge-red'}>{p.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="px-4 py-3">
                    {can('write') && (
                      <div className="flex gap-2">
                        <button onClick={() => setModal(p)} className="text-gray-400 hover:text-black"><Edit2 size={15} /></button>
                        {can('delete') && <button onClick={() => { if(confirm('Deactivate?')) deleteMut.mutate(p.id); }} className="text-gray-400 hover:text-red-600"><Trash2 size={15} /></button>}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            }
          </tbody>
        </table>
        <div className="flex justify-between items-center px-4 py-3 border-t text-sm text-gray-500">
          <span>{data?.total || 0} products</span>
          <div className="flex gap-2">
            <button className="btn-secondary py-1 px-3 text-xs" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</button>
            <span className="px-2 py-1">Page {page}</span>
            <button className="btn-secondary py-1 px-3 text-xs" disabled={(data?.data || []).length < 20} onClick={() => setPage(p => p + 1)}>Next</button>
          </div>
        </div>
      </div>

      {modal !== null && <ProductModal product={modal.id ? modal : null} categories={cats} onClose={() => setModal(null)} onSave={(d) => createMut.mutate(modal.id ? { ...d, id: modal.id } : d)} />}
    </div>
  );
}

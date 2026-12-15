import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getInventory, getInventorySummary, getLowStock, updateInventory, adjustInventory } from '../services/api';
import { AlertTriangle, TrendingDown, Boxes, DollarSign, Edit2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

function EditModal({ item, onClose, onSave }) {
  const [quantity, setQuantity] = useState(item.quantity);
  const [reorder, setReorder] = useState(item.reorder_level);
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-sm">
        <div className="flex justify-between mb-4"><h3 className="font-bold">Update Inventory</h3><button onClick={onClose}><X size={18} /></button></div>
        <p className="text-sm text-gray-500 mb-4">{item.product_name} — Size {item.size} @ {item.warehouse}</p>
        <div className="space-y-3">
          <div><label className="label">Quantity</label><input type="number" className="input" value={quantity} onChange={e => setQuantity(+e.target.value)} min={0} /></div>
          <div><label className="label">Reorder Level</label><input type="number" className="input" value={reorder} onChange={e => setReorder(+e.target.value)} min={0} /></div>
        </div>
        <div className="flex gap-2 mt-4">
          <button className="btn-secondary flex-1" onClick={onClose}>Cancel</button>
          <button className="btn-primary flex-1" onClick={() => onSave(item.id, { quantity, reorder_level: reorder })}>Save</button>
        </div>
      </div>
    </div>
  );
}

export default function InventoryPage() {
  const { can } = useAuth();
  const qc = useQueryClient();
  const [filters, setFilters] = useState({ warehouse: '', low_stock: false });
  const [editing, setEditing] = useState(null);
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({ queryKey: ['inventory', filters, page], queryFn: () => getInventory({ ...filters, low_stock: filters.low_stock || undefined, page, limit: 50 }).then(r => r.data) });
  const { data: summary } = useQuery({ queryKey: ['inv-summary'], queryFn: () => getInventorySummary().then(r => r.data) });

  const updateMut = useMutation({
    mutationFn: ({ id, data }) => updateInventory(id, data),
    onSuccess: () => { qc.invalidateQueries(['inventory']); qc.invalidateQueries(['inv-summary']); setEditing(null); toast.success('Updated!'); },
    onError: () => toast.error('Update failed')
  });

  const warehouses = ['', 'Main Warehouse', 'East Hub', 'West Hub'];

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">Inventory</h1><p className="text-gray-500 text-sm">Track stock levels across all warehouses</p></div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Units', value: (summary?.total_units || 0).toLocaleString(), icon: Boxes, color: 'text-blue-600' },
          { label: 'Total Value', value: `$${parseFloat(summary?.total_value || 0).toLocaleString()}`, icon: DollarSign, color: 'text-green-600' },
          { label: 'Products', value: summary?.total_products || 0, icon: Boxes, color: 'text-black' },
          { label: 'Low Stock', value: summary?.low_stock_count || 0, icon: AlertTriangle, color: 'text-yellow-600' },
          { label: 'Out of Stock', value: summary?.out_of_stock_count || 0, icon: TrendingDown, color: 'text-red-600' }
        ].map(kpi => (
          <div key={kpi.label} className="card flex items-center gap-3">
            <kpi.icon size={22} className={kpi.color} />
            <div><p className="text-xs text-gray-500">{kpi.label}</p><p className="font-bold">{kpi.value}</p></div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="card p-4 flex gap-4 items-center flex-wrap">
        <div>
          <label className="label">Warehouse</label>
          <select className="input w-40" value={filters.warehouse} onChange={e => setFilters({...filters, warehouse: e.target.value})}>
            {warehouses.map(w => <option key={w} value={w}>{w || 'All Warehouses'}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 mt-5">
          <input type="checkbox" id="ls" checked={filters.low_stock} onChange={e => setFilters({...filters, low_stock: e.target.checked})} />
          <label htmlFor="ls" className="text-sm font-medium">Low Stock Only</label>
        </div>
      </div>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b"><tr>
            {['SKU','Product','Category','Size','Warehouse','Quantity','Reserved','Reorder Lvl','Status',''].map(h => (
              <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
            ))}
          </tr></thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? <tr><td colSpan={10} className="text-center py-8 text-gray-400">Loading...</td></tr> :
              (data?.data || []).map(item => {
                const isLow = item.quantity <= item.reorder_level;
                const isOut = item.quantity === 0;
                return (
                  <tr key={item.id} className={`hover:bg-gray-50 ${isOut ? 'bg-red-50' : isLow ? 'bg-yellow-50' : ''}`}>
                    <td className="px-4 py-3 font-mono text-xs">{item.sku}</td>
                    <td className="px-4 py-3 font-medium">{item.product_name}</td>
                    <td className="px-4 py-3 text-gray-500">{item.category_name || '—'}</td>
                    <td className="px-4 py-3">{item.size}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{item.warehouse}</td>
                    <td className="px-4 py-3 font-bold">{item.quantity}</td>
                    <td className="px-4 py-3 text-gray-500">{item.reserved_quantity}</td>
                    <td className="px-4 py-3 text-gray-500">{item.reorder_level}</td>
                    <td className="px-4 py-3">
                      {isOut ? <span className="badge-red">Out of Stock</span> : isLow ? <span className="badge-yellow">Low Stock</span> : <span className="badge-green">In Stock</span>}
                    </td>
                    <td className="px-4 py-3">
                      {can('write') && <button onClick={() => setEditing(item)} className="text-gray-400 hover:text-black"><Edit2 size={15} /></button>}
                    </td>
                  </tr>
                );
              })
            }
          </tbody>
        </table>
        <div className="flex justify-between items-center px-4 py-3 border-t text-sm text-gray-500">
          <span>{data?.total || 0} records</span>
          <div className="flex gap-2">
            <button className="btn-secondary py-1 px-3 text-xs" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Prev</button>
            <span className="px-2 py-1">Page {page}</span>
            <button className="btn-secondary py-1 px-3 text-xs" disabled={(data?.data || []).length < 50} onClick={() => setPage(p => p + 1)}>Next</button>
          </div>
        </div>
      </div>

      {editing && <EditModal item={editing} onClose={() => setEditing(null)} onSave={(id, d) => updateMut.mutate({ id, data: d })} />}
    </div>
  );
}

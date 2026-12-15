import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getSales, getSalesSummary } from '../services/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { DollarSign, ShoppingCart, TrendingUp } from 'lucide-react';

export default function SalesPage() {
  const [period, setPeriod] = useState({ from: '', to: '' });
  const [channel, setChannel] = useState('');
  const [page, setPage] = useState(1);

  const { data: summary } = useQuery({ queryKey: ['sales-summary', period], queryFn: () => getSalesSummary(period).then(r => r.data) });
  const { data, isLoading } = useQuery({ queryKey: ['sales', period, channel, page], queryFn: () => getSales({ ...period, channel: channel || undefined, page, limit: 50 }).then(r => r.data) });

  const channels = ['', 'online', 'retail', 'direct'];

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">Sales</h1><p className="text-gray-500 text-sm">Revenue and order analytics</p></div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', value: `$${parseFloat(summary?.summary?.total_revenue || 0).toLocaleString()}`, icon: DollarSign },
          { label: 'Total Orders', value: summary?.summary?.total_orders || 0, icon: ShoppingCart },
          { label: 'Units Sold', value: (summary?.summary?.total_units_sold || 0).toLocaleString(), icon: TrendingUp },
          { label: 'Avg Order Value', value: `$${parseFloat(summary?.summary?.avg_order_value || 0).toFixed(2)}`, icon: DollarSign }
        ].map(k => (
          <div key={k.label} className="card flex items-center gap-3">
            <k.icon size={22} className="text-black" />
            <div><p className="text-xs text-gray-500">{k.label}</p><p className="font-bold">{k.value}</p></div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4">Revenue by Channel</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={summary?.by_channel || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="channel" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={v => [`$${parseFloat(v).toLocaleString()}`, 'Revenue']} />
              <Bar dataKey="revenue" fill="#111111" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3 className="font-semibold mb-4">Top 5 Products</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={(summary?.top_products || []).slice(0, 5)} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={110} />
              <Tooltip formatter={v => [`$${parseFloat(v).toLocaleString()}`, 'Revenue']} />
              <Bar dataKey="revenue" fill="#FA5400" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 flex gap-4 items-end flex-wrap">
        <div><label className="label">From</label><input type="date" className="input w-36" value={period.from} onChange={e => setPeriod({...period, from: e.target.value})} /></div>
        <div><label className="label">To</label><input type="date" className="input w-36" value={period.to} onChange={e => setPeriod({...period, to: e.target.value})} /></div>
        <div><label className="label">Channel</label>
          <select className="input w-32" value={channel} onChange={e => setChannel(e.target.value)}>
            {channels.map(c => <option key={c} value={c}>{c || 'All'}</option>)}
          </select>
        </div>
        <button className="btn-secondary" onClick={() => { setPeriod({ from: '', to: '' }); setChannel(''); }}>Reset</button>
      </div>

      {/* Sales Table */}
      <div className="card p-0 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b"><tr>
            {['Order ID','Product','Size','Qty','Unit Price','Total','Channel','Region','Date'].map(h => (
              <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
            ))}
          </tr></thead>
          <tbody className="divide-y divide-gray-50">
            {isLoading ? <tr><td colSpan={9} className="text-center py-8">Loading...</td></tr> :
              (data?.data || []).map(s => (
                <tr key={s.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs">{s.order_id}</td>
                  <td className="px-4 py-3 font-medium text-sm">{s.product_name}</td>
                  <td className="px-4 py-3">{s.size}</td>
                  <td className="px-4 py-3">{s.quantity}</td>
                  <td className="px-4 py-3">${s.unit_price}</td>
                  <td className="px-4 py-3 font-semibold">${parseFloat(s.total_amount).toLocaleString()}</td>
                  <td className="px-4 py-3"><span className="badge-blue">{s.channel}</span></td>
                  <td className="px-4 py-3 text-gray-500">{s.region}</td>
                  <td className="px-4 py-3 text-gray-400 text-xs">{new Date(s.sold_at).toLocaleDateString()}</td>
                </tr>
              ))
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
    </div>
  );
}

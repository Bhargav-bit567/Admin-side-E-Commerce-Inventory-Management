import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDashboardOverview, getInventoryHealth, getSalesPerformance } from '../services/api';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { Package, Boxes, TrendingUp, AlertTriangle, DollarSign, ShoppingCart } from 'lucide-react';

const COLORS = ['#111111', '#FA5400', '#757575', '#4B5563', '#9CA3AF'];

function KpiCard({ title, value, icon: Icon, color = 'bg-black', sub }) {
  return (
    <div className="card flex items-start gap-4">
      <div className={`${color} p-3 rounded-xl`}>
        <Icon size={22} className="text-white" />
      </div>
      <div>
        <p className="text-sm text-gray-500">{title}</p>
        <p className="text-2xl font-bold">{value}</p>
        {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data: overview, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => getDashboardOverview().then(r => r.data) });
  const { data: health } = useQuery({ queryKey: ['inv-health'], queryFn: () => getInventoryHealth().then(r => r.data) });
  const { data: perf } = useQuery({ queryKey: ['sales-perf'], queryFn: () => getSalesPerformance({ period: 30 }).then(r => r.data) });

  if (isLoading) return <div className="flex justify-center py-20"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-black"></div></div>;

  const kpis = overview?.kpis || {};

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-gray-500 text-sm">Nike IMS — Real-time inventory & sales overview</p>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Products" value={kpis.total_products || 0} icon={Package} />
        <KpiCard title="Inventory Units" value={(kpis.total_inventory_units || 0).toLocaleString()} icon={Boxes} color="bg-blue-600" />
        <KpiCard title="Monthly Revenue" value={`$${parseFloat(kpis.monthly_revenue || 0).toLocaleString()}`} icon={DollarSign} color="bg-green-600" sub="Last 30 days" />
        <KpiCard title="Monthly Orders" value={kpis.monthly_orders || 0} icon={ShoppingCart} color="bg-purple-600" sub="Last 30 days" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Inventory Value" value={`$${parseFloat(kpis.total_inventory_value || 0).toLocaleString()}`} icon={TrendingUp} color="bg-orange-500" />
        <KpiCard title="Weekly Revenue" value={`$${parseFloat(kpis.weekly_revenue || 0).toLocaleString()}`} icon={DollarSign} color="bg-teal-600" sub="Last 7 days" />
        <KpiCard title="Low Stock Alerts" value={kpis.low_stock_alerts || 0} icon={AlertTriangle} color="bg-yellow-500" />
        <KpiCard title="Out of Stock" value={kpis.out_of_stock || 0} icon={AlertTriangle} color="bg-red-600" />
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Daily Sales */}
        <div className="card">
          <h3 className="font-semibold mb-4">Daily Revenue (30 days)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={perf?.monthly_trend || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={v => [`$${parseFloat(v).toLocaleString()}`, 'Revenue']} />
              <Line type="monotone" dataKey="revenue" stroke="#111111" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Sales by Channel */}
        <div className="card">
          <h3 className="font-semibold mb-4">Sales by Channel</h3>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={perf?.by_channel || []} dataKey="revenue" nameKey="channel" cx="50%" cy="50%" outerRadius={80} label={e => e.channel}>
                {(perf?.by_channel || []).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={v => [`$${parseFloat(v).toLocaleString()}`, 'Revenue']} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Products + Inventory by Category */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4">Top Products by Revenue</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={(perf?.top_products || []).slice(0, 6)} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis type="number" tick={{ fontSize: 10 }} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={120} />
              <Tooltip formatter={v => [`$${parseFloat(v).toLocaleString()}`, 'Revenue']} />
              <Bar dataKey="revenue" fill="#111111" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4">Inventory by Category</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={health?.by_category || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="category" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="units" fill="#FA5400" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Sales */}
      <div className="card">
        <h3 className="font-semibold mb-4">Recent Sales</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-gray-100 text-left text-gray-500 text-xs uppercase">
              <th className="pb-3 pr-4">Order</th><th className="pb-3 pr-4">Product</th>
              <th className="pb-3 pr-4">Qty</th><th className="pb-3 pr-4">Amount</th>
              <th className="pb-3 pr-4">Channel</th><th className="pb-3">Date</th>
            </tr></thead>
            <tbody>
              {(overview?.recent_sales || []).map(s => (
                <tr key={s.order_id} className="border-b border-gray-50 hover:bg-gray-50">
                  <td className="py-3 pr-4 font-mono text-xs">{s.order_id}</td>
                  <td className="py-3 pr-4 font-medium">{s.product}</td>
                  <td className="py-3 pr-4">{s.quantity}</td>
                  <td className="py-3 pr-4 font-semibold">${parseFloat(s.total_amount).toLocaleString()}</td>
                  <td className="py-3 pr-4"><span className="badge-blue badge">{s.channel}</span></td>
                  <td className="py-3 text-gray-400 text-xs">{new Date(s.sold_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

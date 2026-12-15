import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard, Package, Boxes, TrendingUp, MessageSquare,
  FileSpreadsheet, Users, Bot, LogOut, Menu, X, Bell, ChevronDown
} from 'lucide-react';
import clsx from 'clsx';

const navItems = [
  { path: '/', icon: LayoutDashboard, label: 'Dashboard', exact: true },
  { path: '/products', icon: Package, label: 'Products' },
  { path: '/inventory', icon: Boxes, label: 'Inventory' },
  { path: '/sales', icon: TrendingUp, label: 'Sales' },
  { path: '/prompt', icon: MessageSquare, label: 'AI Prompt' },
  { path: '/excel', icon: FileSpreadsheet, label: 'Excel Tools' },
  { path: '/users', icon: Users, label: 'Users', adminOnly: true },
  { path: '/agents', icon: Bot, label: 'AI Agents', adminOnly: true }
];

const roleColors = {
  admin: 'badge-red',
  inventory_manager: 'badge-blue',
  analyst: 'badge-green',
  viewer: 'badge-gray'
};

export default function Layout() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handleSignOut = () => { signOut(); navigate('/login'); };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className={clsx('bg-black text-white flex flex-col transition-all duration-300', sidebarOpen ? 'w-64' : 'w-16')}>
        {/* Logo */}
        <div className="flex items-center justify-between px-4 py-5 border-b border-gray-800">
          {sidebarOpen && (
            <div>
              <span className="text-2xl font-black tracking-tighter">NIKE</span>
              <span className="text-xs text-gray-400 block -mt-1">Admin IMS</span>
            </div>
          )}
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-400 hover:text-white p-1">
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 overflow-y-auto">
          {navItems.filter(item => !item.adminOnly || user?.role === 'admin').map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              className={({ isActive }) => clsx(
                'flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors',
                isActive ? 'bg-white text-black' : 'text-gray-400 hover:text-white hover:bg-gray-800'
              )}
            >
              <item.icon size={18} className="flex-shrink-0" />
              {sidebarOpen && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* User info */}
        <div className="p-4 border-t border-gray-800">
          {sidebarOpen ? (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center text-black font-bold text-sm">
                {user?.name?.[0] || 'A'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.name}</p>
                <span className={clsx('badge text-xs', roleColors[user?.role] || 'badge-gray')}>{user?.role}</span>
              </div>
              <button onClick={handleSignOut} className="text-gray-400 hover:text-white"><LogOut size={16} /></button>
            </div>
          ) : (
            <button onClick={handleSignOut} className="text-gray-400 hover:text-white w-full flex justify-center">
              <LogOut size={18} />
            </button>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        <div className="p-6 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

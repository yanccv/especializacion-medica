import { useState } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, User, Bell, Calendar, FileText, CreditCard, Settings, LogOut, Home, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

export function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  const navItems = [
    { name: 'Dashboard', href: '/dashboard', icon: <Home size={20} /> },
    { name: 'Pacientes', href: '/dashboard/patients', icon: <Users size={20} /> },
    { name: 'Citas', href: '/dashboard/appointments', icon: <Calendar size={20} /> },
    { name: 'Consultas', href: '/dashboard/consultations', icon: <FileText size={20} /> },
    { name: 'Facturas', href: '/dashboard/invoices', icon: <CreditCard size={20} /> },
    { name: 'Configuración', href: '/dashboard/settings', icon: <Settings size={20} /> },
  ];

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed left-0 top-0 h-full w-64 bg-white border-r border-gray-200 z-50 transform transition-transform duration-300',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between px-6 border-b border-gray-200">
          <span className="text-lg font-bold text-medical-600">Medical-Vital</span>
          <button onClick={() => setSidebarOpen(false)} className="p-2 hover:bg-gray-100 rounded-md">
            <X size={20} />
          </button>
        </div>
        <nav className="p-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-medical-50 text-medical-600'
                    : 'text-gray-600 hover:bg-gray-100'
                )
              }
            >
              {item.icon}
              {item.name}
            </NavLink>
          ))}
          <NavLink
            to="/dashboard/settings/audit"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium transition-colors',
                isActive
                  ? 'bg-medical-50 text-medical-600'
                  : 'text-gray-600 hover:bg-gray-100'
              )
            }
          >
            <Settings size={20} />
            Auditoría
          </NavLink>
          <button
            onClick={() => localStorage.removeItem('token') || window.location.reload()}
            className="flex items-center gap-3 px-4 py-3 rounded-md text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut size={20} />
            Cerrar sesión
          </button>
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 pl-64 lg:pl-0">
        {/* Mobile header */}
        <header className="flex h-16 items-center justify-between px-4 py-2 border-b border-gray-200 bg-white lg:hidden">
          <button onClick={() => setSidebarOpen(true)} className="p-2 hover:bg-gray-100 rounded-md">
            <Menu size={20} />
          </button>
          <span className="text-lg font-bold text-medical-600">Medical-Vital</span>
          <div className="flex items-center gap-2">
            <button className="p-2 hover:bg-gray-100 rounded-md"><Bell size={20} /></button>
            <button className="p-2 hover:bg-gray-100 rounded-md"><User size={20} /></button>
          </div>
        </header>

        <main className="p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <div className="w-full max-w-md p-8 bg-white rounded-xl shadow-lg border border-gray-200">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-medical-600">Medical-Vital</h1>
          <p className="text-sm text-gray-600">Consultorio Médico Especializado</p>
        </div>
        {children}
      </div>
    </div>
  );
}
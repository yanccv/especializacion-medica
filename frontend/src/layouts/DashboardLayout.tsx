import { useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { Menu, X, User, Bell, Calendar, FileText, CreditCard, Settings, LogOut, Home, Users, Stethoscope, BarChart3, ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

export function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { name: 'Dashboard', href: '/dashboard', icon: <Home size={20} /> },
    { name: 'Pacientes', href: '/dashboard/patients', icon: <Users size={20} /> },
    { name: 'Médicos', href: '/dashboard/doctors', icon: <Stethoscope size={20} /> },
    { name: 'Servicios', href: '/dashboard/services', icon: <FileText size={20} /> },
    { name: 'Citas', href: '/dashboard/appointments', icon: <Calendar size={20} /> },
    { name: 'Consultas', href: '/dashboard/consultations', icon: <FileText size={20} /> },
    { name: 'Facturas', href: '/dashboard/invoices', icon: <CreditCard size={20} /> },
    { name: 'Reportes', href: '/dashboard/reports', icon: <BarChart3 size={20} /> },
    { name: 'Trazabilidad SENIAT', href: '/dashboard/seniat-logs', icon: <ShieldCheck size={20} /> },
    { name: 'Configuración', href: '/dashboard/settings', icon: <Settings size={20} /> },
  ];

  const closeSidebar = () => setSidebarOpen(false);

  return (
    <div className="min-h-screen bg-gray-50 lg:pl-64">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 transform transition-transform duration-300 lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between px-6 border-b border-gray-200">
          <span className="text-lg font-bold text-medical-600">Medical-System</span>
          <button
            type="button"
            onClick={closeSidebar}
            className="p-2 hover:bg-gray-100 rounded-md lg:hidden"
            aria-label="Cerrar menú"
          >
            <X size={20} />
          </button>
        </div>
        <nav className="p-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.name}
              to={item.href}
              end={item.href === '/dashboard'}
              onClick={closeSidebar}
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
            onClick={closeSidebar}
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
            type="button"
            onClick={() => {
              localStorage.removeItem('token');
              localStorage.removeItem('refresh_token');
              localStorage.removeItem('user');
              window.location.assign('/login');
            }}
            className="flex w-full items-center gap-3 px-4 py-3 rounded-md text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <LogOut size={20} />
            Cerrar sesión
          </button>
        </nav>
      </aside>

      {/* Main content */}
      <div className="min-w-0 flex-1">
        {/* Mobile header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between px-4 py-2 border-b border-gray-200 bg-white lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="p-2 hover:bg-gray-100 rounded-md"
            aria-label="Abrir menú"
          >
            <Menu size={20} />
          </button>
          <span className="text-lg font-bold text-medical-600">Medical-System</span>
          <div className="flex items-center gap-2">
            <span className="p-2 text-gray-500" aria-hidden="true"><Bell size={20} /></span>
            <span className="p-2 text-gray-500" aria-hidden="true"><User size={20} /></span>
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}
    </div>
  );
}
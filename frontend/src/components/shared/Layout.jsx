import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { Menu, X } from 'lucide-react'

const Layout = ({ children }) => {
  const { user, logout } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [adminSubmenuOpen, setAdminSubmenuOpen] = useState(false)
  const location = useLocation()

  const menuItems = [
    {
      permission: 'can_manage_staff',
      label: 'ຜູ້ດູແລລະບົບ',
      icon: '👨‍💼',
      submenu: [
        { label: 'ຈັດການພະນັກງານ', path: '/admin', permission: 'can_manage_staff' },
        { label: 'ຈັດການລາຍການຕວດ', path: '/admin/tests', permission: 'can_manage_prices' },
        { label: 'ລາຍງານລາຍຮັບ', path: '/admin/revenue', permission: 'can_view_revenue' }
      ]
    },
    {
      permission: 'can_process_payment',
      label: 'ພະນັກງານການເງິນ',
      path: '/cashier',
      icon: '💰'
    },
    {
      permission: 'can_enter_results',
      label: 'ເຕັກນິກ',
      path: '/technician',
      icon: '🔬'
    }
  ]

  const hasPermission = (permission) => {
    return user?.permissions?.[permission] === 1
  }

  const filteredMenuItems = menuItems.filter(item => hasPermission(item.permission))

  const handleLogout = () => {
    logout()
  }

  return (
    <div className="min-h-screen bg-gray-50 font-sans" style={{ fontFamily: 'Noto Sans Lao, sans-serif' }}>
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 px-4 py-3 backdrop-blur-md bg-white/70 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
          >
            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
          <h1 className="text-lg font-semibold" style={{ color: '#1e3a5f' }}>
            ລະບົບແລບໂຮງໝໍ
          </h1>
          <div className="w-10"></div>
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-black/50"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-full w-64 z-40 backdrop-blur-md bg-white/80 border-r border-gray-200 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Sidebar Header */}
          <div className="p-6 border-b border-gray-200">
            <h1 className="text-xl font-bold" style={{ color: '#1e3a5f' }}>
              ລະບົບແລບໂຮງໝໍ
            </h1>
          </div>

          {/* Menu Items */}
          <nav className="flex-1 p-4 space-y-2">
            {filteredMenuItems.map((item) => (
              <div key={item.label}>
                {item.submenu ? (
                  <div>
                    <button
                      onClick={() => setAdminSubmenuOpen(!adminSubmenuOpen)}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                        location.pathname.startsWith('/admin')
                          ? 'bg-blue-50 text-blue-700 shadow-sm'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{item.icon}</span>
                        <span className="font-medium">{item.label}</span>
                      </div>
                      <span className="text-sm">{adminSubmenuOpen ? '▼' : '▶'}</span>
                    </button>
                    {adminSubmenuOpen && (
                      <div className="ml-4 mt-2 space-y-1">
                        {item.submenu
                          .filter(subItem => hasPermission(subItem.permission))
                          .map((subItem) => (
                            <Link
                              key={subItem.path}
                              to={subItem.path}
                              onClick={() => setSidebarOpen(false)}
                              className={`block px-4 py-2 rounded-lg transition-all duration-200 ${
                                location.pathname === subItem.path
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'text-gray-600 hover:bg-gray-100'
                              }`}
                            >
                              {subItem.label}
                            </Link>
                          ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    to={item.path}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                      location.pathname.startsWith(item.path)
                        ? 'bg-blue-50 text-blue-700 shadow-sm'
                        : 'text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    <span className="text-xl">{item.icon}</span>
                    <span className="font-medium">{item.label}</span>
                  </Link>
                )}
              </div>
            ))}
          </nav>

          {/* User Info in Sidebar (Mobile) */}
          <div className="lg:hidden p-4 border-t border-gray-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold" style={{ backgroundColor: '#1e3a5f' }}>
                {user?.first_name?.[0] || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 truncate">
                  {user?.first_name} {user?.last_name}
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="lg:ml-64">
        {/* Desktop Navbar */}
        <header className="hidden lg:block fixed top-0 right-0 left-64 z-30 px-6 py-4 backdrop-blur-md bg-white/70 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-700">
              {(() => {
                if (location.pathname === '/admin/tests') return 'ຈັດການລາຍການຕວດ'
                if (location.pathname === '/admin/revenue') return 'ລາຍງານລາຍຮັບ'
                if (location.pathname.startsWith('/admin')) return 'ຈັດການພະນັກງານ'
                return filteredMenuItems.find(item => location.pathname.startsWith(item.path))?.label || ''
              })()}
            </h2>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold" style={{ backgroundColor: '#1e3a5f' }}>
                  {user?.first_name?.[0] || 'U'}
                </div>
                <div>
                  <p className="font-medium text-gray-900">
                    {user?.first_name} {user?.last_name}
                  </p>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="px-4 py-2 rounded-lg text-white font-medium transition-all duration-200 hover:opacity-90"
                style={{ backgroundColor: '#1e3a5f' }}
              >
                ອອກຈາກລະບົບ
              </button>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="pt-16 lg:pt-20 min-h-screen">
          <div className="p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}

export default Layout

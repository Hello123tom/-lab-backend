import { Routes, Route, Navigate } from 'react-router-dom'
import ProtectedRoute from './components/shared/ProtectedRoute'
import PermissionGuard from './components/shared/PermissionGuard'
import Layout from './components/shared/Layout'
import Login from './pages/Login'
import CashierDashboard from './pages/cashier/CashierDashboard'
import TechnicianDashboard from './pages/technician/TechnicianDashboard'
import OrderDetail from './pages/technician/OrderDetail'
import LabResultReport from './pages/technician/LabResultReport'
import StaffManagement from './pages/admin/StaffManagement'
import TestManagement from './pages/admin/TestManagement'
import RevenueDashboard from './pages/admin/RevenueDashboard'
import Invoice from './pages/cashier/Invoice'

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <Layout>
              <PermissionGuard permission="can_manage_staff">
                <StaffManagement />
              </PermissionGuard>
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/tests"
        element={
          <ProtectedRoute>
            <Layout>
              <PermissionGuard permission="can_manage_prices">
                <TestManagement />
              </PermissionGuard>
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/revenue"
        element={
          <ProtectedRoute>
            <Layout>
              <PermissionGuard permission="can_view_revenue">
                <RevenueDashboard />
              </PermissionGuard>
            </Layout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/cashier/*"
        element={
          <ProtectedRoute>
            <Layout>
              <PermissionGuard permission="can_process_payment">
                <CashierDashboard />
              </PermissionGuard>
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/cashier/invoice/:orderId"
        element={
          <ProtectedRoute>
            <Layout>
              <PermissionGuard permission="can_process_payment">
                <Invoice />
              </PermissionGuard>
            </Layout>
          </ProtectedRoute>
        }
      />

      <Route
        path="/technician"
        element={
          <ProtectedRoute>
            <Layout>
              <PermissionGuard permission="can_enter_results">
                <TechnicianDashboard />
              </PermissionGuard>
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/technician/order/:orderId"
        element={
          <ProtectedRoute>
            <Layout>
              <PermissionGuard permission="can_enter_results">
                <OrderDetail />
              </PermissionGuard>
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/technician/result/:orderId"
        element={
          <ProtectedRoute>
            <Layout>
              <PermissionGuard permissions={['can_enter_results', 'can_process_payment']}>
                <LabResultReport />
              </PermissionGuard>
            </Layout>
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default App

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { ProtectedRoute } from './routes/ProtectedRoute'
import { AdminLayout } from './layouts/AdminLayout'
import { StaffLayout } from './layouts/StaffLayout'
import { RetailerLayout } from './layouts/RetailerLayout'
import { LoginPage } from './pages/auth/LoginPage'
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage'
import { NotFoundPage, UnauthorizedPage } from './pages/auth/ErrorPages'
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage'
import { MedicinesPage } from './pages/admin/MedicinesPage'
import { SuppliersPage } from './pages/admin/SuppliersPage'
import { RetailersPage } from './pages/admin/RetailersPage'
import { InventoryPage } from './pages/admin/InventoryPage'
import { PurchasesPage } from './pages/admin/PurchasesPage'
import { OrderDetailPage, OrdersPage } from './pages/admin/OrdersPage'
import { DispatchPage } from './pages/admin/DispatchPage'
import { InvoicesPage } from './pages/admin/InvoicesPage'
import { LedgerPage, PaymentsPage } from './pages/admin/PaymentsLedgerPage'
import { ReturnsPage } from './pages/admin/ReturnsPage'
import { ReportsPage } from './pages/admin/ReportsPage'
import { AuditLogsPage, SettingsPage, StaffPage } from './pages/admin/StaffAuditSettingsPage'
import { StaffDashboardPage } from './pages/staff/StaffDashboardPage'
import { StaffOrderEntryPage } from './pages/staff/StaffOrderEntryPage'
import { PendingApprovalPage, RetailerRegisterPage } from './pages/retailer/RetailerRegisterPage'
import { StoreHomePage } from './pages/retailer/StoreHomePage'
import { StoreCataloguePage } from './pages/retailer/StoreCataloguePage'
import { StoreProductDetailPage } from './pages/retailer/StoreProductDetailPage'
import { StoreCartCheckoutPage } from './pages/retailer/StoreCartCheckoutPage'
import { StoreOrderDetailPage, StoreOrdersPage } from './pages/retailer/StoreOrdersPage'
import { StoreInvoicesPage, StorePaymentsPage, StoreProfilePage } from './pages/retailer/StoreFinanceProfilePage'

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage portal="workspace" />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Public Retailer Auth & Registration */}
          <Route path="/store/login" element={<LoginPage portal="store" />} />
          <Route path="/store/register" element={<RetailerRegisterPage />} />
          <Route path="/store/pending-approval" element={<PendingApprovalPage />} />

          {/* Portal A: Owner / Administrator */}
          <Route element={<ProtectedRoute allowedRoles={['owner']} />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="medicines" element={<MedicinesPage />} />
              <Route path="medicines/new" element={<MedicinesPage />} />
              <Route path="medicines/:id" element={<MedicinesPage />} />
              <Route path="inventory" element={<InventoryPage mode="import" />} />
              <Route path="inventory/batches" element={<InventoryPage mode="batches" />} />
              <Route path="inventory/movements" element={<InventoryPage mode="movements" />} />
              <Route path="inventory/expiring" element={<InventoryPage mode="expiring" />} />
              <Route path="suppliers" element={<SuppliersPage />} />
              <Route path="suppliers/:id" element={<SuppliersPage />} />
              <Route path="retailers" element={<RetailersPage />} />
              <Route path="retailers/pending" element={<RetailersPage pendingOnly />} />
              <Route path="retailers/:id" element={<RetailersPage />} />
              <Route path="purchases" element={<PurchasesPage />} />
              <Route path="purchases/new" element={<PurchasesPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="orders/:id" element={<OrderDetailPage />} />
              <Route path="invoices" element={<InvoicesPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="ledger" element={<LedgerPage />} />
              <Route path="dispatch" element={<DispatchPage />} />
              <Route path="returns" element={<ReturnsPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="staff" element={<StaffPage />} />
              <Route path="audit-logs" element={<AuditLogsPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Route>

          {/* Portal B: Staff */}
          <Route element={<ProtectedRoute allowedRoles={['staff', 'owner']} />}>
            <Route path="/staff" element={<StaffLayout />}>
              <Route index element={<Navigate to="/staff/dashboard" replace />} />
              <Route path="dashboard" element={<StaffDashboardPage />} />
              <Route path="orders/new" element={<StaffOrderEntryPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="orders/:id" element={<OrderDetailPage />} />
              <Route path="purchases" element={<PurchasesPage />} />
              <Route path="inventory" element={<InventoryPage mode="batches" />} />
              <Route path="dispatch" element={<DispatchPage />} />
              <Route path="payments" element={<PaymentsPage />} />
              <Route path="retailers" element={<RetailersPage />} />
            </Route>
          </Route>

          {/* Portal C: Medical Store / Retailer */}
          <Route element={<ProtectedRoute allowedRoles={['retailer']} />}>
            <Route path="/store" element={<RetailerLayout />}>
              <Route index element={<Navigate to="/store/home" replace />} />
              <Route path="home" element={<StoreHomePage />} />
              <Route path="catalogue" element={<StoreCataloguePage />} />
              <Route path="product/:id" element={<StoreProductDetailPage />} />
              <Route path="cart" element={<StoreCartCheckoutPage />} />
              <Route path="checkout" element={<StoreCartCheckoutPage checkout />} />
              <Route path="orders" element={<StoreOrdersPage />} />
              <Route path="orders/:id" element={<StoreOrderDetailPage />} />
              <Route path="invoices" element={<StoreInvoicesPage />} />
              <Route path="payments" element={<StorePaymentsPage />} />
              <Route path="profile" element={<StoreProfilePage />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

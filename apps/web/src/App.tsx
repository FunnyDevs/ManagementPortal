import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ClientDetailPage } from './pages/ClientDetailPage';
import { ClientsPage } from './pages/ClientsPage';
import { DashboardPage } from './pages/DashboardPage';
import { DebtsPage } from './pages/DebtsPage';
import { LedgerPage } from './pages/LedgerPage';
import { AccountsPage } from './pages/settings/AccountsPage';
import { CategoriesPage } from './pages/settings/CategoriesPage';
import { CompaniesPage } from './pages/settings/CompaniesPage';
import { ROUTES } from './routes';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path={ROUTES.dashboard} element={<DashboardPage />} />
        <Route path={ROUTES.clients} element={<ClientsPage />} />
        <Route path={ROUTES.clientPattern} element={<ClientDetailPage />} />
        <Route path={ROUTES.ledger} element={<LedgerPage />} />
        <Route path={ROUTES.debts} element={<DebtsPage />} />
        <Route path={ROUTES.companies} element={<CompaniesPage />} />
        <Route path={ROUTES.accounts} element={<AccountsPage />} />
        <Route path={ROUTES.categories} element={<CategoriesPage />} />
        <Route path="*" element={<Navigate to={ROUTES.dashboard} replace />} />
      </Route>
    </Routes>
  );
}

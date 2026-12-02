import { NavLink, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ROUTES } from '../routes';
import { Icon, type IconName } from './Icon';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
  end?: boolean;
}

const MAIN_NAV: NavItem[] = [
  { to: ROUTES.dashboard, label: 'nav.dashboard', icon: 'dashboard', end: true },
  { to: ROUTES.clients, label: 'nav.clients', icon: 'clients' },
  { to: ROUTES.ledger, label: 'nav.ledger', icon: 'ledger' },
  { to: ROUTES.debts, label: 'nav.debts', icon: 'debts' },
];

const SETTINGS_NAV: NavItem[] = [
  { to: ROUTES.companies, label: 'nav.companies', icon: 'building' },
  { to: ROUTES.accounts, label: 'nav.accounts', icon: 'bank' },
  { to: ROUTES.categories, label: 'nav.categories', icon: 'tag' },
];

function NavList({ items }: { items: NavItem[] }) {
  const { t } = useTranslation();
  return (
    <nav className="nav">
      {items.map((item) => (
        <NavLink key={item.to} to={item.to} end={item.end}>
          <Icon name={item.icon} />
          {t(item.label)}
        </NavLink>
      ))}
    </nav>
  );
}

export function Layout() {
  const { t } = useTranslation();
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            {t('app.name').charAt(0)}
          </div>
          {t('app.name')}
        </div>
        <NavList items={MAIN_NAV} />
        <div>
          <div className="nav-title">{t('nav.settings')}</div>
          <NavList items={SETTINGS_NAV} />
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}

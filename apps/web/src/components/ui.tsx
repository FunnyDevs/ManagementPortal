import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../api/http';
import { errorText } from './form/errors';
import { Icon } from './Icon';
import { Modal } from './Modal';

/** Piccoli componenti di presentazione condivisi. */

export function Kpi({ label, value, hint, tone, dark }: { label: string; value: string; hint?: string; tone?: 'in' | 'out' | 'warn'; dark?: boolean }) {
  return (
    <div className={`kpi${dark ? ' dark' : ''}`}>
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value${tone ? ` tone-${tone}` : ''}`}>{value}</div>
      {hint && <div className="kpi-hint">{hint}</div>}
    </div>
  );
}

export type BadgeTone = 'ok' | 'warn' | 'out' | 'neutral';

export function Badge({ tone, children }: { tone: BadgeTone; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function PageHeader({ title, sub, crumbs, actions }: { title: ReactNode; sub?: ReactNode; crumbs?: ReactNode; actions?: ReactNode }) {
  return (
    <>
      {crumbs && <div className="crumbs">{crumbs}</div>}
      <header className="page-header">
        <div>
          <h1>{title}</h1>
          {sub && <div className="sub">{sub}</div>}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </header>
    </>
  );
}

export function Loading() {
  const { t } = useTranslation();
  return <div className="loading">{t('common.loading')}</div>;
}

export function ErrorBanner({ error }: { error: unknown }) {
  const { t } = useTranslation();
  const code = error instanceof ApiError ? error.code : 'generic';
  return <div className="banner error">{errorText(t, code)}</div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function IconButton({ icon, label, onClick, danger }: { icon: 'edit' | 'trash' | 'plus'; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" className={`icon-btn${danger ? ' danger' : ''}`} aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} size={16} />
    </button>
  );
}

/** Pulsante di eliminazione con conferma e gestione dell'errore (es. elemento in uso). */
export function DeleteButton({ onConfirm, label, message }: { onConfirm: () => Promise<unknown>; label?: string; message: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const close = () => {
    setOpen(false);
    setError(null);
  };
  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      close();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {label ? (
        <button type="button" className="btn danger" onClick={() => setOpen(true)}>
          {label}
        </button>
      ) : (
        <IconButton icon="trash" label={t('actions.delete')} danger onClick={() => setOpen(true)} />
      )}
      {open && (
        <Modal
          title={t('confirm.title')}
          onClose={close}
          footer={
            <>
              <button type="button" className="btn" onClick={close}>
                {t('actions.cancel')}
              </button>
              <button type="button" className="btn danger" disabled={busy} onClick={confirm}>
                {t('actions.delete')}
              </button>
            </>
          }
        >
          <p style={{ margin: 0 }}>{message}</p>
          {error !== null && <ErrorBanner error={error} />}
        </Modal>
      )}
    </>
  );
}

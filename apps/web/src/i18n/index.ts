import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import it from './locales/it.json';

export const DEFAULT_LOCALE = 'it';
/** Locale per Intl (formattazione di valuta e date). */
export const INTL_LOCALE = 'it-IT';
export const CURRENCY = 'EUR';

void i18n.use(initReactI18next).init({
  resources: { it: { translation: it } },
  lng: DEFAULT_LOCALE,
  fallbackLng: DEFAULT_LOCALE,
  interpolation: { escapeValue: false },
});

export default i18n;

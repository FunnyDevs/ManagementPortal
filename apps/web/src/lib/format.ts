import { VAT, centsToUnits } from '@sater/shared';
import { CURRENCY, INTL_LOCALE } from '../i18n';

const money = new Intl.NumberFormat(INTL_LOCALE, { style: 'currency', currency: CURRENCY, useGrouping: 'always' });
const amount = new Intl.NumberFormat(INTL_LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' });
const percent = new Intl.NumberFormat(INTL_LOCALE, { style: 'percent', maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat(INTL_LOCALE, { day: '2-digit', month: '2-digit', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat(INTL_LOCALE, { day: '2-digit', month: '2-digit' });
const monthLabel = new Intl.DateTimeFormat(INTL_LOCALE, { month: 'long', year: 'numeric' });
const longDate = new Intl.DateTimeFormat(INTL_LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** Le date ISO sono interpretate come date locali (senza fuso orario). */
const parseIso = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number?];
  return new Date(y, m - 1, d ?? 1);
};

export const formatMoney = (cents: number) => money.format(centsToUnits(cents));
export const formatAmount = (cents: number) => amount.format(centsToUnits(cents));
/** Aliquota in punti base (2200) → "22%". */
export const formatRate = (basisPoints: number) => percent.format(basisPoints / VAT.BASIS_POINTS_100);
export const formatDate = (iso: string) => date.format(parseIso(iso));
export const formatShortDate = (iso: string) => shortDate.format(parseIso(iso));
export const formatMonth = (month: string) => {
  const label = monthLabel.format(parseIso(month));
  return label.charAt(0).toUpperCase() + label.slice(1);
};
export const formatLongDate = (d: Date) => {
  const label = longDate.format(d);
  return label.charAt(0).toUpperCase() + label.slice(1);
};

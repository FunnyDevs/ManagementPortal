import type { Account, Client, Company } from '@sater/shared';
import type { FieldDef } from '../form/fields';
import { accountOptions, companyOptions } from '../../lib/options';

/** Definizioni dei campi dei form, condivise tra le pagine. */

/** Anagrafica cliente con le aziende del consorzio che gli fatturano. */
export const clientFields = (companies: Company[] | undefined): FieldDef[] => [
  { name: 'name', label: 'fields.clientName', type: 'text', required: true },
  { name: 'vatNumber', label: 'fields.vatNumber', type: 'text' },
  { name: 'contactName', label: 'fields.contactName', type: 'text' },
  { name: 'email', label: 'fields.email', type: 'email' },
  { name: 'phone', label: 'fields.phone', type: 'text' },
  {
    name: 'companyIds',
    label: 'fields.linkedCompanies',
    type: 'multiselect',
    options: companyOptions(companies),
    hint: 'clients.linkedHint',
  },
  { name: 'notes', label: 'fields.notes', type: 'textarea' },
];

/** L'azienda che fattura si sceglie tra quelle del consorzio collegate al cliente. */
export const invoiceFields = (client: Client, companies: Company[] | undefined): FieldDef[] => [
  { name: 'number', label: 'fields.invoiceNumber', type: 'text', required: true },
  { name: 'date', label: 'fields.invoiceDate', type: 'date', required: true },
  {
    name: 'companyId',
    label: 'fields.issuingCompany',
    type: 'select',
    required: true,
    options: companyOptions(companies).filter((o) => client.companyIds.includes(Number(o.value))),
    hint: 'clients.issuingHint',
  },
  { name: 'amountCents', label: 'fields.amountGross', type: 'money', required: true },
  { name: 'vatRateBp', label: 'fields.vatRate', type: 'percent', required: true },
  { name: 'offer', label: 'fields.offer', type: 'text' },
  { name: 'signed', label: 'fields.signed', type: 'checkbox' },
  { name: 'notes', label: 'fields.notes', type: 'textarea' },
];

/** Incasso, restituzione o pagamento debito: data, importo, conto e note. */
export const accountEntryFields = (accounts: Account[] | undefined, dateLabel: string): FieldDef[] => [
  { name: 'date', label: dateLabel, type: 'date', required: true },
  { name: 'amountCents', label: 'fields.amount', type: 'money', required: true },
  { name: 'accountId', label: 'fields.account', type: 'select', required: true, options: accountOptions(accounts), full: true },
  { name: 'notes', label: 'fields.notes', type: 'textarea' },
];


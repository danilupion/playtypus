import { en } from './en.js';
import { es } from './es.js';

export type Messages = typeof en;

export const locales = ['en', 'es'] as const;
export type Locale = (typeof locales)[number];

export const messages: Readonly<Record<Locale, Messages>> = { en, es };

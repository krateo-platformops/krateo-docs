import {useSyncExternalStore} from 'react';
import {ROLE_KEY} from '../roles.mjs';

// The role lives on <html data-role>, where CSS reads it, and in localStorage for the next visit.
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const read = () => document.documentElement.dataset.role ?? '';

export function setRole(role: string): void {
  if (role) document.documentElement.dataset.role = role;
  else delete document.documentElement.dataset.role;
  try { role ? localStorage.setItem(ROLE_KEY, role) : localStorage.removeItem(ROLE_KEY); } catch { /* private window: the role lasts for this page */ }
  listeners.forEach((l) => l());
}
export const useRole = (): string => useSyncExternalStore(subscribe, read, () => '');

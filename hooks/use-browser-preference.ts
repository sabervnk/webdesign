'use client';

import {useSyncExternalStore} from 'react';

const updated = 'classer-preference-updated';
const values = new Map<string, string>();

function subscribe(callback: () => void) {
 window.addEventListener('storage', callback);
 window.addEventListener(updated, callback);
 return () => {
  window.removeEventListener('storage', callback);
  window.removeEventListener(updated, callback);
 };
}

export function useBrowserPreference<T extends string>(key: string, fallback: T, alternate: T) {
 const value = useSyncExternalStore(subscribe, () => {
  let stored = values.get(key);
  try { stored = window.localStorage.getItem(key) ?? undefined; } catch {}
  return stored === alternate ? alternate : fallback;
 }, () => fallback);
 return [value, (next: T) => {
  values.set(key, next);
  try { window.localStorage.setItem(key, next); } catch {}
  window.dispatchEvent(new Event(updated));
 }] as const;
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  clearMockAuthPrincipal,
  getMockAuthPrincipal,
  setMockAuthPrincipal,
} from './authBridge';

const storageSnapshot = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, index) => storage.key(index))
    .filter((key): key is string => key !== null)
    .sort()
    .map((key) => [key, storage.getItem(key)]);

describe('mock auth bridge', () => {
  beforeEach(() => {
    clearMockAuthPrincipal();
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    clearMockAuthPrincipal();
    vi.restoreAllMocks();
  });

  it('keeps only an in-memory user id, role, and authenticated state', () => {
    expect(getMockAuthPrincipal()).toBeNull();

    setMockAuthPrincipal('backend-user-42', 'APPRAISAL_OFFICER');

    const snapshot = getMockAuthPrincipal();
    expect(snapshot).toEqual({
      authenticated: true,
      userId: 'backend-user-42',
      role: 'APPRAISAL_OFFICER',
    });
    expect(Object.keys(snapshot ?? {}).sort()).toEqual(['authenticated', 'role', 'userId']);

    if (!snapshot) throw new Error('Expected an authenticated mock principal.');
    snapshot.userId = 'mutated-copy';
    expect(getMockAuthPrincipal()?.userId).toBe('backend-user-42');

    clearMockAuthPrincipal();
    expect(getMockAuthPrincipal()).toBeNull();
  });

  it('does not write its principal to browser storage', () => {
    localStorage.setItem('existing-local-value', 'keep-local');
    sessionStorage.setItem('existing-session-value', 'keep-session');
    const localBefore = storageSnapshot(localStorage);
    const sessionBefore = storageSnapshot(sessionStorage);
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem');
    const clear = vi.spyOn(Storage.prototype, 'clear');

    setMockAuthPrincipal('backend-user-99', 'MANAGEMENT_OFFICER');
    expect(getMockAuthPrincipal()?.role).toBe('MANAGEMENT_OFFICER');
    clearMockAuthPrincipal();

    expect(setItem).not.toHaveBeenCalled();
    expect(removeItem).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    expect(storageSnapshot(localStorage)).toEqual(localBefore);
    expect(storageSnapshot(sessionStorage)).toEqual(sessionBefore);
  });
});

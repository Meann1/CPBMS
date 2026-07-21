import { afterEach, describe, expect, it } from 'vitest';

import type { MockDatabase } from '../../shared/types/domain';
import { createSeedDatabase, SEED_SCHEMA_VERSION } from '../data/seed';
import { createMockStore, MOCK_STORE_STORAGE_KEY } from './mockStore';

afterEach(() => {
  localStorage.clear();
});

describe('mock store persistence', () => {
  it('drops legacy persisted state instead of migrating token-bearing session data', () => {
    const legacyToken = 'legacy-demo-session-sensitive-value';
    const legacy = createSeedDatabase() as MockDatabase & {
      session?: { token: string };
    };
    legacy.schemaVersion = SEED_SCHEMA_VERSION - 1;
    legacy.session = { token: legacyToken };
    legacy.auditLogs[0] = { ...legacy.auditLogs[0], entityId: legacyToken };
    localStorage.setItem(MOCK_STORE_STORAGE_KEY, JSON.stringify(legacy));

    const store = createMockStore(localStorage);

    expect(store.getState().schemaVersion).toBe(SEED_SCHEMA_VERSION);
    expect(store.getState().auditLogs.some((entry) => entry.entityId === legacyToken)).toBe(false);
    expect(localStorage.getItem(MOCK_STORE_STORAGE_KEY)).toBeNull();
  });
});

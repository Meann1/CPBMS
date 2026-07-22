import { afterEach, describe, expect, it } from 'vitest';

import type { MockDatabase } from '../../shared/types/domain';
import { createSeedDatabase, SEED_SCHEMA_VERSION } from '../data/seed';
import { createMockStore, MOCK_STORE_STORAGE_KEY } from './mockStore';

afterEach(() => {
  localStorage.clear();
});

describe('mock store persistence', () => {
  it('rehydrates workflow aggregates and their history after a store reload', () => {
    const seed = createSeedDatabase();
    const application = structuredClone(seed.applications[0]);
    application.id = 'application-persisted-test';
    application.code = 'HS-PERSISTED-TEST';
    application.history = application.history.map((entry) => ({
      ...entry,
      id: 'history-persisted-test',
      applicationId: application.id,
    }));
    const officialDocument = {
      ...structuredClone(seed.officialDocuments[0]),
      id: 'official-document-persisted-test',
      applicationId: application.id,
    };
    const notification = {
      ...structuredClone(seed.notifications[0]),
      id: 'notification-persisted-test',
      deepLink: `/citizen/applications/${application.id}`,
    };
    const auditLog = {
      ...structuredClone(seed.auditLogs[0]),
      id: 'audit-persisted-test',
      entityId: application.id,
    };
    const store = createMockStore(localStorage);
    store.update((draft) => {
      draft.applications.push(application);
      draft.officialDocuments.push(officialDocument);
      draft.notifications.push(notification);
      draft.auditLogs.push(auditLog);
    });

    const rehydrated = createMockStore(localStorage).getState();

    expect(rehydrated.applications.find((item) => item.id === application.id)).toEqual(application);
    expect(rehydrated.officialDocuments.find((item) => item.id === officialDocument.id)).toEqual(
      officialDocument,
    );
    expect(rehydrated.notifications.find((item) => item.id === notification.id)).toEqual(
      notification,
    );
    expect(rehydrated.auditLogs.find((item) => item.id === auditLog.id)).toEqual(auditLog);
  });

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

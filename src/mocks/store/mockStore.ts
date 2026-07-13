import type { AuthSession, MockDatabase, MockScenario, User } from '../../shared/types/domain';
import { createSeedDatabase, SEED_SCHEMA_VERSION } from '../data/seed';

export const MOCK_STORE_STORAGE_KEY = 'commune-policy-beneficiary.mock-store.v1';

type Listener = (state: MockDatabase) => void;
type StateUpdater = (current: MockDatabase) => MockDatabase | void;

const clone = <T>(value: T): T => structuredClone(value);

const getBrowserStorage = (): Storage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
};

const loadPersistedState = (storage?: Storage): MockDatabase => {
  if (!storage) return createSeedDatabase();
  try {
    const serialized = storage.getItem(MOCK_STORE_STORAGE_KEY);
    if (!serialized) return createSeedDatabase();
    const parsed = JSON.parse(serialized) as MockDatabase;
    if (parsed.schemaVersion !== SEED_SCHEMA_VERSION) return createSeedDatabase();
    return parsed;
  } catch {
    return createSeedDatabase();
  }
};

export interface MockStore {
  getState: () => MockDatabase;
  replaceState: (next: MockDatabase) => MockDatabase;
  update: (updater: StateUpdater) => MockDatabase;
  reset: () => MockDatabase;
  setScenario: (scenario: MockScenario) => MockDatabase;
  setSession: (session: AuthSession | null) => MockDatabase;
  getCurrentUser: () => User | undefined;
  subscribe: (listener: Listener) => () => void;
}

export const createMockStore = (storage = getBrowserStorage()): MockStore => {
  let state = loadPersistedState(storage);
  const listeners = new Set<Listener>();

  const persist = () => {
    try {
      storage?.setItem(MOCK_STORE_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The demo remains usable with in-memory state when storage is unavailable/quota-limited.
    }
  };

  const notify = () => {
    const snapshot = clone(state);
    listeners.forEach((listener) => listener(snapshot));
  };

  const replaceState = (next: MockDatabase): MockDatabase => {
    state = clone(next);
    persist();
    notify();
    return clone(state);
  };

  const update = (updater: StateUpdater): MockDatabase => {
    const draft = clone(state);
    const returned = updater(draft);
    return replaceState(returned ?? draft);
  };

  const reset = (): MockDatabase => {
    const next = createSeedDatabase();
    try {
      storage?.removeItem(MOCK_STORE_STORAGE_KEY);
    } catch {
      // Ignore storage failures and reset the in-memory copy.
    }
    return replaceState(next);
  };

  const store: MockStore = {
    getState: () => clone(state),
    replaceState,
    update,
    reset,
    setScenario: (scenario) =>
      update((draft) => {
        draft.scenario = scenario;
      }),
    setSession: (session) =>
      update((draft) => {
        draft.session = session;
      }),
    getCurrentUser: () => {
      if (!state.session || new Date(state.session.expiresAt).getTime() <= Date.now())
        return undefined;
      return clone(state.users.find((user) => user.id === state.session?.userId));
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  if (typeof window !== 'undefined' && storage) {
    window.addEventListener('storage', (event) => {
      if (event.key !== MOCK_STORE_STORAGE_KEY || !event.newValue) return;
      try {
        const next = JSON.parse(event.newValue) as MockDatabase;
        if (next.schemaVersion === SEED_SCHEMA_VERSION) {
          state = next;
          notify();
        }
      } catch {
        // Ignore malformed cross-tab state; the current tab keeps its valid state.
      }
    });
  }

  return store;
};

export const mockStore = createMockStore();
export const resetMockStore = (): MockDatabase => mockStore.reset();

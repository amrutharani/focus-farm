import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { openDatabaseAsync } from 'expo-sqlite';
import { FarmRepository } from '../db/repository.ts';
import type { Snapshot } from '../domain/rules.ts';
import { pendingBlockerExit, acknowledgeBlockerExit, reconcileBlockerExit, syncAppBlocking } from '../services/appBlocking';
import { syncSessionNotification } from '../services/notifications';
let repository: FarmRepository | null = null;
let boot: Promise<void> | null = null;
let work: Promise<void> = Promise.resolve();
interface FarmState {
    snapshot: Snapshot | null;
    loading: boolean;
    busy: boolean;
    error: string | null;
    notice: string | null;
    now: number;
    feedingEvents: Record<string, number>;
    blockingError: string | null;
    init: () => Promise<void>;
    refresh: () => Promise<void>;
    pulse: () => void;
    act: (fn: (repo: FarmRepository) => Promise<unknown>, message?: string) => Promise<void>;
    clearNotice: () => void;
}
export const useFarm = create<FarmState>((set, get) => ({
    snapshot: null, loading: true, busy: false, error: null, notice: null, now: Date.now(), feedingEvents: {}, blockingError: null,
    init: () => {
        if (boot)
            return boot;
        set({ loading: true, error: null });
        boot = (async () => {
            try {
                const old = await AsyncStorage.getItem('little-pause-garden-v1');
                let legacy: unknown;
                try {
                    legacy = old ? JSON.parse(old) : undefined;
                }
                catch {
                    legacy = undefined;
                }
                const db = await openDatabaseAsync('focus-farm.db');
                repository = new FarmRepository(db);
                const exit = await pendingBlockerExit();
                await repository.initialize(legacy, exit);
                if (exit)
                    await acknowledgeBlockerExit(exit.sessionId);
                await get().refresh();
                set({ loading: false });
            }
            catch (e) {
                set({ loading: false, error: e instanceof Error ? e.message : 'Could not open your farm. Please retry.' });
                boot = null;
            }
        })();
        return boot;
    },
    refresh: async () => {
        if (!repository)
            return;
        await reconcileBlockerExit(repository);
        const snapshot = await repository.snapshot();
        set({ snapshot, now: Date.now() });
        try {
            await syncAppBlocking(snapshot);
            set({ blockingError: null });
        }
        catch {
            set({ blockingError: 'App blocking could not update. Check Android Accessibility settings.' });
        }
        void syncSessionNotification(snapshot);
    },
    pulse: () => {
        set({ now: Date.now() });
        const session = get().snapshot?.session;
        if (session?.status === 'running' && session.deadline && session.deadline <= Date.now() && !get().busy)
            void get().act(async (repo) => {
                const done = await repo.recover();
                if (done)
                    set({ notice: session.session_tree_kind ? 'Session complete. Your tree is planted in Garden. Coins and XP saved. Take a break.' : 'Session complete. Plant growth, coins and XP saved. Take an offline break.' });
            });
    },
    act: (fn, message) => {
        const next = work.then(async () => {
            if (!repository) {
                set({ notice: 'Your farm is still opening.' });
                return;
            }
            set({ busy: true });
            try {
                const previousPets = get().snapshot?.pets;
                await reconcileBlockerExit(repository);
                await fn(repository);
                await get().refresh();
                const changed = get().snapshot?.pets.filter(p => previousPets?.some(old => old.id === p.id && old.last_fed_day !== p.last_fed_day && p.last_fed_day));
                if (changed?.length) {
                    const at = Date.now();
                    set({ feedingEvents: { ...Object.fromEntries(Object.entries(get().feedingEvents).filter(([, time]) => at - time < 10000)), ...Object.fromEntries(changed.map(p => [p.id, at])) }, now: at });
                }
                if (message)
                    set({ notice: message });
            }
            catch (e) {
                set({ notice: e instanceof Error ? e.message : 'Something went wrong. Please try again.' });
            }
            finally {
                set({ busy: false });
            }
        });
        work = next.catch(() => { });
        return next;
    },
    clearNotice: () => set({ notice: null })
}));

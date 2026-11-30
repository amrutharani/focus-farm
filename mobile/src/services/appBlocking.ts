import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import { blockingFocusState, type BlockerExit } from '../domain/blocking';
import type { Snapshot } from '../domain/rules';
import type { FarmRepository } from '../db/repository';
export interface BlockableApp {
    packageName: string;
    name: string;
    protected: boolean;
}
export interface BlockerStatus {
    available: boolean;
    permissionGranted: boolean;
    active: boolean;
    selectedCount: number;
    serviceRunning: boolean;
}
interface NativeBlocker {
    getStatus(): Promise<Omit<BlockerStatus, 'available'>>;
    listApps(): Promise<BlockableApp[]>;
    openSettings(): Promise<void>;
    setFocusState(id: string | null, deadline: number, enabled: boolean, packages: string[], consented: boolean): Promise<void>;
    getPendingExit(): Promise<BlockerExit | null>;
    acknowledgeExit(id: string): Promise<void>;
}
const native = Platform.OS === 'android' ? requireOptionalNativeModule<NativeBlocker>('FocusFarmBlocker') : null;
export const blockingAvailable = !!native;
export async function getBlockerStatus(): Promise<BlockerStatus> {
    return native ? { available: true, ...await native.getStatus() } : { available: false, permissionGranted: false, active: false, selectedCount: 0, serviceRunning: false };
}
export async function listBlockableApps() { return native ? native.listApps() : []; }
export async function openBlockingSettings() {
    if (!native)
        throw new Error('App blocking needs an installed Android build. Expo Go cannot enable it.');
    await native.openSettings();
}
export const pendingBlockerExit = () => native ? native.getPendingExit() : Promise.resolve(null);
export const acknowledgeBlockerExit = async (id: string) => { await native?.acknowledgeExit(id); };
export async function reconcileBlockerExit(repository: FarmRepository) {
    const exit = await pendingBlockerExit();
    if (exit) {
        await repository.applyBlockerExit(exit);
        await acknowledgeBlockerExit(exit.sessionId);
    }
}
export async function syncAppBlocking(snapshot: Snapshot) {
    if (!native)
        return;
    const state = blockingFocusState(snapshot);
    await native.setFocusState(state.sessionId, state.deadline, state.enabled, state.packages, state.consented);
}
export async function ensureBlockingReady(snapshot: Snapshot) {
    if (!blockingFocusState(snapshot).enabled)
        return;
    const status = await getBlockerStatus();
    if (!status.available)
        throw new Error('Blocking is enabled but this is Expo Go. Use the Android build or turn blocking off in Profile → App blocking.');
    if (!status.permissionGranted || !status.serviceRunning)
        throw new Error('App blocking is not ready. Enable Focus Farm in Android Accessibility settings, or turn blocking off before starting.');
    if (!status.selectedCount)
        throw new Error('Choose at least one distracting app in Profile → App blocking. Essential phone apps cannot be blocked.');
}

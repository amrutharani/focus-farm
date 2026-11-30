import type { Snapshot } from './rules.ts';
export interface BlockingConfig {
    enabled: boolean;
    consented: boolean;
    packages: string[];
}
export interface BlockerExit {
    sessionId: string;
    endedAt: number;
}
export const BLOCKING_SETTING = 'app_blocking';
export const BLOCKING_DISCLOSURE = 'Focus Farm uses Android Accessibility to detect the app you open and cover selected apps during focus. It uses app identifiers only, without reading screen text, messages, or contacts. Your selection stays on this device and no app activity is sent anywhere. Phone, Contacts, Settings, and emergency access stay available. You can disable the service in Android Settings at any time.';
export function validateBlockingConfig(config: BlockingConfig): BlockingConfig {
    if (!config || typeof config.enabled !== 'boolean' || typeof config.consented !== 'boolean' || !Array.isArray(config.packages) || config.packages.length > 250 || config.packages.some(p => typeof p !== 'string' || !/^[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+$/.test(p)))
        throw new Error('Choose valid Android apps from the list.');
    const packages = [...new Set(config.packages)];
    if (config.enabled && (!config.consented || !packages.length))
        throw new Error('Accept the app-blocking explanation and choose at least one app first.');
    return { enabled: config.enabled, consented: config.consented, packages };
}
export function blockingConfig(settings: Record<string, string>): BlockingConfig {
    try {
        return validateBlockingConfig(JSON.parse(settings[BLOCKING_SETTING] || '{}'));
    }
    catch {
        return { enabled: false, consented: false, packages: [] };
    }
}
export function blockingFocusState(snapshot: Snapshot, now = Date.now()) {
    const config = blockingConfig(snapshot.settings);
    const running = config.enabled && snapshot.session?.status === 'running' && (snapshot.session.deadline ?? 0) > now;
    return { ...config, sessionId: running ? snapshot.session!.id : null, deadline: running ? snapshot.session!.deadline! : 0 };
}

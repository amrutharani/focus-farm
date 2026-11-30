import { CARE, PLANT_GROWTH_MINUTES } from './catalog.ts';
export const localDay = (at = Date.now()) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function shiftDay(day: string, days: number) { const [y, m, d] = day.split('-').map(Number); const date = new Date(y, m - 1, d + days, 12); return localDay(date.getTime()); }
export function daysBetween(a: string, b: string) { const nums = (s: string) => s.split('-').map(Number); const [ay, am, ad] = nums(a), [by, bm, bd] = nums(b); return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000); }
export function streak(activeDays: string[], today = localDay()) {
    const days = new Set(activeDays);
    let cursor = days.has(today) ? today : shiftDay(today, -1), count = 0;
    while (days.has(cursor)) {
        count++;
        cursor = shiftDay(cursor, -1);
    }
    return count;
}
export function rewardForSeconds(seconds: number) { return Math.max(0, Math.floor(seconds / 60)); }
export function isUnlocked(minutes: number, days: number, requirement: {
    minutes: number;
    days: number;
}) { return minutes >= requirement.minutes && days >= requirement.days; }
export function growthStage(progress: number, required: number) {
    const ratio = Math.max(0, progress) / Math.max(1, required);
    return ratio >= 1 ? 4 : ratio >= .65 ? 3 : ratio >= .25 ? 2 : ratio > 0 ? 1 : 0;
}
export function petStatus(lastFed: string, today = localDay(), vacationStart: string | null = null) {
    const missed = Math.max(0, daysBetween(lastFed, vacationStart && vacationStart < today ? vacationStart : today));
    return { missed, hunger: Math.min(100, missed * 35), happiness: Math.max(20, 100 - Math.max(0, missed - CARE.unhappyDay + 1) * 25), health: missed >= CARE.sickDay ? 35 : 100, sick: missed >= CARE.sickDay, hungry: missed >= CARE.hungryDay };
}
export function remainingSeconds(session: Session | null, now = Date.now()) {
    if (!session)
        return 0;
    return session.status === 'running' ? Math.max(0, Math.ceil(((session.deadline ?? now) - now) / 1000)) : Math.max(0, session.planned_seconds - session.elapsed_seconds);
}
export interface Session {
    id: string;
    status: 'running' | 'paused' | 'completed' | 'cancelled';
    planned_seconds: number;
    elapsed_seconds: number;
    started_at: number;
    last_started_at: number | null;
    deadline: number | null;
    completed_at: number | null;
    day: string | null;
    task: string;
    growth_baseline: number;
    growth_plant_id?: string | null;
    session_tree_kind?: string | null;
    session_tree_area?: number | null;
    session_tree_required?: number | null;
}
export interface OwnedPlant {
    id: string;
    catalog_id: string;
    area_id: number;
    growth_minutes: number;
    required_minutes: number;
    slot: number | null;
    collected: number;
    forest_at?: number | null;
    legacy_kind: string | null;
}
export interface FarmPet {
    id: string;
    name: string;
    species: 'cat' | 'dog';
    area_id: number;
    appearance: 'miso' | 'butter' | 'olive' | 'pip';
    adopted_day: string;
    last_fed_day: string | null;
    food_stock: number;
}
export interface Stats {
    total_minutes: number;
    xp: number;
    selected_plant_id: string | null;
}
export interface Snapshot {
    stats: Stats;
    balance: number;
    todayMinutes: number;
    activeDays: string[];
    streak: number;
    session: Session | null;
    plants: OwnedPlant[];
    forest: OwnedPlant[];
    areas: GardenArea[];
    pets: FarmPet[];
    pantry: {
        cat: number;
        dog: number;
    };
    areaDecorations: {
        area_id: number;
        item_id: string;
    }[];
    ownedItems: string[];
    unlocks: string[];
    history: Session[];
    settings: Record<string, string>;
}
export const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
export interface GardenArea {
    id: number;
    name: string;
    unlocked_at: number;
    unlock_focus_xp: number;
    unlock_active_days: number;
}
export const areaName = (id: number) => ["Cottage garden", "Sunny meadow", "Blossom corner", "Orchard lane"][id] || `Meadow ${id + 1}`;
/** Unfinished growth shown during focus is a preview, never a persisted reward. */
export function previewGrowth(plant: OwnedPlant, session: Session | null, now = Date.now()) {
    if (!session || plant.growth_minutes >= plant.required_minutes)
        return plant.growth_minutes;
    const elapsedMinutes = (session.planned_seconds - remainingSeconds(session, now)) / 60;
    const pending = Math.max(0, elapsedMinutes - session.growth_baseline);
    // A plant cannot look mature until completion has actually committed.
    return Math.min(plant.required_minutes - .001, plant.growth_minutes + pending);
}
export const petCare = (pet: FarmPet, today: string, vacationStart: string | null = null) => petStatus(pet.last_fed_day ?? shiftDay(pet.adopted_day, -1), today, vacationStart);
/** Active focus always has a growing visual, even when every saved tree is mature. */
export function homeFocusPlant(plants: OwnedPlant[], selectedId: string | null, session: Session | null) {
    const selected = plants.find(p => p.id === selectedId);
    const growing = selected && selected.growth_minutes < selected.required_minutes
        ? selected : plants.find(p => p.growth_minutes < p.required_minutes);
    const previous = selected ?? plants[0];
    if (session && (session.session_tree_kind || !growing)) {
        const kind = session.session_tree_kind ?? previous?.catalog_id ?? 'apple';
        const plant: OwnedPlant = { id: `session-tree:${session.id}`, catalog_id: kind, area_id: session.session_tree_area ?? previous?.area_id ?? 0, growth_minutes: 0, required_minutes: PLANT_GROWTH_MINUTES, slot: null, collected: 0, legacy_kind: null };
        return { plant, sessionOnly: true };
    }
    if (growing)
        return { plant: growing, sessionOnly: false };
    return { plant: previous, sessionOnly: false };
}
/** Live batch preview does not grant plants or growth until the whole session completes. */
export function previewGrowthBatch(plant: OwnedPlant, session: Session | null, now: number) {
    if (!session || plant.growth_minutes >= plant.required_minutes)
        return { minutes: plant.growth_minutes, ready: 0, pending: false };
    const elapsed = Math.max(0, (session.planned_seconds - remainingSeconds(session, now)) / 60 - session.growth_baseline);
    const total = plant.growth_minutes + elapsed, ready = Math.floor(total / PLANT_GROWTH_MINUTES), remainder = total % PLANT_GROWTH_MINUTES;
    return { minutes: ready > 0 && remainder < .000001 ? PLANT_GROWTH_MINUTES : remainder, ready, pending: elapsed > 0 };
}

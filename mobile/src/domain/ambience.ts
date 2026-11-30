import type { FarmPet } from './rules.ts';
export type PetPose = 'wander' | 'sleep' | 'snuggle' | 'play' | 'wake' | 'eat';
export function farmLight(at: number) {
    const hour = new Date(at).getHours();
    const phase = hour < 6 || hour >= 19 ? 'night' : hour < 8 ? 'dawn' : hour >= 17 ? 'dusk' : 'day';
    const night = phase === 'night', warm = phase === 'dawn' || phase === 'dusk';
    return { phase, night, skyTop: night ? '#142e3e' : warm ? '#f5bf99' : '#e0f0f7', skyBottom: night ? '#46636b' : warm ? '#ffe5bd' : '#f9eed9', hillBack: night ? '#527466' : warm ? '#b5bf8f' : '#c2d6ac', hillFront: night ? '#426957' : '#a7c38b', grass: night ? '#638650' : '#91c568', edge: night ? '#405e39' : '#709d49', plot: night ? '#749255' : '#a8d47e' };
}
export function feedingPose(startedAt: number | undefined, now: number): 'wake' | 'eat' | null {
    if (startedAt === undefined)
        return null;
    const elapsed = Math.max(0, now - startedAt);
    return elapsed < 900 ? 'wake' : elapsed < 7500 ? 'eat' : null;
}
export function friendship(pet: FarmPet, neighbors: FarmPet[], now: number): {
    pose: PetPose;
    partner?: string;
    groupIndex?: number;
    action: string;
} {
    const local = neighbors.filter(p => p.area_id === pet.area_id);
    const cats = local.filter(p => p.species === 'cat');
    const phase = Math.floor(now / 1000) % 90;
    if (phase >= 20 && phase < 40 && pet.species === 'cat' && cats.slice(0, 2).some(p => p.id === pet.id) && cats.length >= 2) {
        const index = cats.findIndex(p => p.id === pet.id), other = cats[1 - index];
        return { pose: 'snuggle', partner: other.name, groupIndex: index, action: `Curled up beside ${other.name}. Best nap buddies.` };
    }
    if (phase >= 40 && phase < 60 && local.length >= 2 && pet.appearance !== 'miso')
        return { pose: 'play', action: pet.species === 'dog' ? 'Playing gently with the cats.' : 'Chasing butterflies with a friend.' };
    if (pet.appearance === 'miso' || farmLight(now).night && phase >= 60)
        return { pose: 'sleep', action: pet.species === 'dog' ? 'Curled up for a little snooze.' : 'Sleeping peacefully. Sweet dreams.' };
    return { pose: 'wander', action: pet.species === 'dog' ? 'Exploring the farm and wagging their tail.' : 'Walking through the flowers.' };
}
export const hasCottage = (areaId: number, items: {
    area_id: number;
    item_id: string;
}[]) => areaId === 0 || items.some(i => i.area_id === areaId && i.item_id === 'cottage');
export const mealSurface = (items: string[]) => items.includes('bowl') ? 'bowl' as const : 'ground' as const;

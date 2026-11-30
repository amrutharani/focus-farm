import type { GardenArea, OwnedPlant } from './rules.ts';
export const LAND_UNLOCK = { focusXp: 1000, activeDays: 15, plots: 15 } as const;
// Ten required varieties fill ten plots; the remaining five plots accept any mature plants, including repeats.
export const LAND_PLANT_TYPES = ['apple', 'mango', 'orange', 'peach', 'carrot', 'pumpkin', 'tomato', 'sunflower', 'tulip', 'rose'] as const;
export function landProgress(area: GardenArea, plants: OwnedPlant[], xp: number, activeDays: number) {
    const grown = plants.filter(p => p.forest_at == null && p.area_id === area.id && p.slot !== null && p.growth_minutes >= p.required_minutes);
    const present = new Set(grown.map(p => p.catalog_id)), missing = LAND_PLANT_TYPES.filter(id => !present.has(id));
    const xpRequired = (area.unlock_focus_xp ?? 0) + LAND_UNLOCK.focusXp;
    const daysRequired = (area.unlock_active_days ?? 0) + LAND_UNLOCK.activeDays;
    return { grown: grown.length, missing, present: [...present], xpRequired, daysRequired, xpProgress: Math.max(0, xp - (area.unlock_focus_xp ?? 0)), daysProgress: Math.max(0, activeDays - (area.unlock_active_days ?? 0)), ready: grown.length >= LAND_UNLOCK.plots && missing.length === 0 && xp >= xpRequired && activeDays >= daysRequired };
}

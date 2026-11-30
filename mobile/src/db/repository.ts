import type { Connection, Database } from './port.ts';
import { AREA_ITEMS, CATALOG, CARE, PETS, PLANT_GROWTH_MINUTES } from '../domain/catalog.ts';
import { areaName, daysBetween, isUnlocked, localDay, newId, petCare, remainingSeconds, rewardForSeconds, shiftDay, streak } from '../domain/rules.ts';
import type { FarmPet, GardenArea, OwnedPlant, Session, Snapshot, Stats } from '../domain/rules.ts';
import { LAND_UNLOCK, landProgress } from '../domain/land.ts';
import { BLOCKING_SETTING, validateBlockingConfig, type BlockerExit, type BlockingConfig } from '../domain/blocking.ts';
import { migrate } from './migrations.ts';
const setting = async (tx: Connection, key: string, value: string) => { await tx.runAsync('INSERT INTO app_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', key, value); };
export class FarmRepository {
    db: Database;
    constructor(db: Database) { this.db = db; }
    async initialize(legacy?: unknown, blockerExit?: BlockerExit | null) { await migrate(this.db); await this.importLegacy(legacy); if (blockerExit)
        await this.applyBlockerExit(blockerExit); await this.applyGrowthMigration(); await this.prepareActiveGrowth(); await this.recover(); await this.db.withExclusiveTransactionAsync(async (tx) => { await this.unlock(tx, Date.now()); await this.unlockAreas(tx, Date.now()); await this.placeMaturePlants(tx, Date.now()); await this.ensureGrowingSelection(tx); }); }
    private async balance(tx: Connection) {
        return (await tx.getFirstAsync<{
            balance: number;
        }>('SELECT COALESCE(SUM(amount),0) balance FROM wallet_transactions'))!.balance;
    }
    private async activeDays(tx: Connection) {
        return (await tx.getAllAsync<{
            day: string;
        }>('SELECT day FROM focus_sessions WHERE status=\'completed\' AND day IS NOT NULL GROUP BY day HAVING SUM(planned_seconds)/60>=? ORDER BY day DESC', CARE.activeMinutes)).map(d => d.day);
    }
    private async unlock(tx: Connection, now: number) {
        const stats = (await tx.getFirstAsync<Stats>('SELECT * FROM user_statistics WHERE id=1'))!;
        const days = (await this.activeDays(tx)).length;
        for (const item of CATALOG)
            if (isUnlocked(stats.total_minutes, days, item))
                await tx.runAsync('INSERT OR IGNORE INTO unlock_achievements(id,earned_at) VALUES(?,?)', item.id, now);
        for (const [id, condition] of [['first-focus', stats.total_minutes > 0], ['kitten', stats.total_minutes >= 60], ['three-active-days', days >= 3]] as const)
            if (condition)
                await tx.runAsync('INSERT OR IGNORE INTO unlock_achievements(id,earned_at) VALUES(?,?)', id, now);
    }
    private async ensureGrowingSelection(tx: Connection) {
        const current = await tx.getFirstAsync<OwnedPlant>('SELECT p.* FROM owned_plants p JOIN user_statistics s ON s.selected_plant_id=p.id WHERE s.id=1');
        if (current && current.growth_minutes < current.required_minutes)
            return;
        const next = await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE growth_minutes<required_minutes ORDER BY area_id,slot LIMIT 1');
        await tx.runAsync('UPDATE user_statistics SET selected_plant_id=? WHERE id=1', next?.id ?? null);
    }
    private async prepareActiveGrowth() {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            const session = await tx.getFirstAsync<Session>("SELECT * FROM focus_sessions WHERE status IN ('running','paused')");
            if (session && !session.growth_plant_id && !session.session_tree_kind)
                await this.recordGrowthPlan(tx, session.id);
        });
    }
    private async recordGrowthPlan(tx: Connection, id: string) {
        await this.ensureGrowingSelection(tx);
        const selected = await tx.getFirstAsync<OwnedPlant>('SELECT p.* FROM owned_plants p JOIN user_statistics s ON s.selected_plant_id=p.id WHERE s.id=1');
        if (selected) {
            await tx.runAsync('UPDATE focus_sessions SET growth_plant_id=? WHERE id=?', selected.id, id);
            return;
        }
        const previous = await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants ORDER BY area_id,slot LIMIT 1');
        const kind = previous && CATALOG.some(i => i.kind === 'plant' && i.id === previous.catalog_id) ? previous!.catalog_id : 'apple';
        const area = Number((await tx.getFirstAsync<{
            value: string;
        }>("SELECT value FROM app_settings WHERE key='garden_area'"))?.value ?? previous?.area_id ?? 0);
        await tx.runAsync('UPDATE focus_sessions SET session_tree_kind=?,session_tree_area=?,session_tree_required=? WHERE id=?', kind, area, PLANT_GROWTH_MINUTES, id);
    }
    private async applyGrowthMigration() {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            const pending = await tx.getFirstAsync<{
                value: string;
            }>("SELECT value FROM app_settings WHERE key='growth_v6_pending'");
            if (!pending)
                return;
            const credits = JSON.parse(pending.value) as {
                id: string;
                kind: string;
                area: number;
                minutes: number;
            }[];
            for (const credit of credits)
                await this.growBatch(tx, { id: `migration-v6:${credit.id}`, session_tree_kind: credit.kind, session_tree_area: credit.area }, credit.minutes, Date.now());
            await tx.runAsync("DELETE FROM app_settings WHERE key='growth_v6_pending'");
        });
    }
    private async nextPlot(tx: Connection, preferredArea: number | null | undefined, now: number) {
        await this.unlockAreas(tx, now);
        const areas = await tx.getAllAsync<GardenArea>('SELECT * FROM garden_areas ORDER BY id');
        areas.sort((a, b) => Number(b.id === preferredArea) - Number(a.id === preferredArea));
        for (const area of areas) {
            const occupied = (await tx.getAllAsync<{
                slot: number;
            }>('SELECT slot FROM owned_plants WHERE area_id=? AND slot IS NOT NULL', area.id)).map(p => p.slot);
            const slot = Array.from({ length: LAND_UNLOCK.plots }, (_, i) => i).find(i => !occupied.includes(i));
            if (slot !== undefined)
                return { areaId: area.id, slot: slot as number | null };
        }
        return { areaId: areas[0].id, slot: null as number | null };
    }
    private async placeMaturePlants(tx: Connection, now: number) {
        const waiting = await tx.getAllAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE forest_at IS NULL AND slot IS NULL AND growth_minutes>=required_minutes ORDER BY area_id,id');
        for (const plant of waiting) {
            const place = await this.nextPlot(tx, plant.area_id, now);
            if (place.slot === null)
                break;
            await tx.runAsync('UPDATE owned_plants SET area_id=?,slot=? WHERE id=?', place.areaId, place.slot, plant.id);
        }
        await this.unlockAreas(tx, now);
    }
    private async insertGrowthPlant(tx: Connection, id: string, kind: string, preferredArea: number | null | undefined, progress: number, now: number) {
        const place = await this.nextPlot(tx, preferredArea, now);
        const slot = progress >= PLANT_GROWTH_MINUTES ? place.slot : null;
        await tx.runAsync('INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,area_id) VALUES(?,?,?,?,?,?)', id, kind, progress, PLANT_GROWTH_MINUTES, slot, place.areaId);
        await setting(tx, 'last_session_tree_id', id);
        await setting(tx, 'garden_area', String(place.areaId));
    }
    private async growBatch(tx: Connection, s: Pick<Session, 'id' | 'session_tree_kind' | 'session_tree_area' | 'growth_plant_id'>, minutes: number, now: number) {
        let remaining = Math.max(0, minutes), ordinal = 0, lastPartial: string | null = null;
        let kind = s.session_tree_kind ?? 'apple', area = s.session_tree_area;
        if (!s.session_tree_kind && s.growth_plant_id) {
            const plant = await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE id=?', s.growth_plant_id);
            if (plant) {
                kind = plant.catalog_id;
                area = plant.area_id;
                const used = Math.min(remaining, Math.max(0, PLANT_GROWTH_MINUTES - plant.growth_minutes));
                const progress = Math.min(PLANT_GROWTH_MINUTES, plant.growth_minutes + used);
                await tx.runAsync('UPDATE owned_plants SET growth_minutes=?,required_minutes=? WHERE id=?', progress, PLANT_GROWTH_MINUTES, plant.id);
                if (progress >= PLANT_GROWTH_MINUTES)
                    await this.placeMaturePlants(tx, now);
                remaining -= used;
                if (progress < PLANT_GROWTH_MINUTES)
                    lastPartial = plant.id;
                await setting(tx, 'last_session_tree_id', plant.id);
                await setting(tx, 'garden_area', String(plant.area_id));
            }
        }
        while (remaining > 0) {
            const progress = Math.min(remaining, PLANT_GROWTH_MINUTES);
            const id = `session-tree:${s.id}${ordinal ? `:${ordinal}` : ''}`;
            await this.insertGrowthPlant(tx, id, kind, area, progress, now);
            if (progress < PLANT_GROWTH_MINUTES)
                lastPartial = id;
            remaining -= progress;
            ordinal++;
        }
        await this.placeMaturePlants(tx, now);
        if (lastPartial)
            await tx.runAsync('UPDATE user_statistics SET selected_plant_id=? WHERE id=1', lastPartial);
        else
            await this.ensureGrowingSelection(tx);
    }
    private async plantSessionTree(tx: Connection, s: Session, now: number) {
        if (await tx.getFirstAsync('SELECT id FROM owned_plants WHERE id=?', `session-tree:${s.id}`))
            return;
        await this.growBatch(tx, s, Math.max(0, rewardForSeconds(s.planned_seconds) - s.growth_baseline), now);
    }
    async restoreLastSessionTree(id: string, now = Date.now()) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            if (await tx.getFirstAsync("SELECT key FROM app_settings WHERE key='legacy_tree_restore_v1'"))
                throw new Error('Your previous session tree has already been restored.');
            const latest = await tx.getFirstAsync<Session>("SELECT * FROM focus_sessions WHERE status='completed' AND id NOT LIKE 'legacy%' ORDER BY completed_at DESC LIMIT 1");
            if (!latest || latest.id !== id || latest.growth_plant_id || latest.session_tree_kind)
                throw new Error('This session already has a saved growth result.');
            const restored = { ...latest, session_tree_kind: 'apple', session_tree_area: Number((await tx.getFirstAsync<{
                    value: string;
                }>("SELECT value FROM app_settings WHERE key='garden_area'"))?.value || 0), session_tree_required: PLANT_GROWTH_MINUTES };
            await this.plantSessionTree(tx, restored, now);
            await tx.runAsync('UPDATE focus_sessions SET session_tree_kind=?,session_tree_area=?,session_tree_required=? WHERE id=?', restored.session_tree_kind, restored.session_tree_area, restored.session_tree_required, id);
            await setting(tx, 'legacy_tree_restore_v1', id);
            await this.unlockAreas(tx, now);
            await this.ensureGrowingSelection(tx);
        });
    }
    private async unlockAreas(tx: Connection, now: number) {
        const areas = await tx.getAllAsync<GardenArea>('SELECT * FROM garden_areas ORDER BY id');
        const xp = (await tx.getFirstAsync<{
            xp: number;
        }>('SELECT xp FROM user_statistics WHERE id=1'))!.xp;
        const days = (await this.activeDays(tx)).length;
        for (const area of areas) {
            if (await tx.getFirstAsync('SELECT id FROM garden_areas WHERE id=?', area.id + 1))
                continue;
            const plants = await tx.getAllAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE area_id=?', area.id);
            if (landProgress(area, plants, xp, days).ready)
                await tx.runAsync('INSERT OR IGNORE INTO garden_areas(id,name,unlocked_at,unlock_focus_xp,unlock_active_days) VALUES(?,?,?,?,?)', area.id + 1, areaName(area.id + 1), now, xp, days);
        }
    }
    async snapshot(now = Date.now()): Promise<Snapshot> {
        const stats = (await this.db.getFirstAsync<Stats>('SELECT * FROM user_statistics WHERE id=1'))!;
        const activeDays = await this.activeDays(this.db);
        return { areaDecorations: await this.db.getAllAsync<{
                area_id: number;
                item_id: string;
            }>('SELECT * FROM area_decorations'), pets: await this.db.getAllAsync<FarmPet>('SELECT p.*,s.food_stock FROM farm_pets p JOIN pet_pantry s ON p.species=s.species ORDER BY p.area_id,p.id'), pantry: { cat: (await this.db.getFirstAsync<{
                    food_stock: number;
                }>("SELECT food_stock FROM pet_pantry WHERE species='cat'"))!.food_stock, dog: (await this.db.getFirstAsync<{
                    food_stock: number;
                }>("SELECT food_stock FROM pet_pantry WHERE species='dog'"))!.food_stock }, stats, balance: await this.balance(this.db), todayMinutes: (await this.db.getFirstAsync<{
                minutes: number;
            }>("SELECT COALESCE(SUM(planned_seconds)/60,0) minutes FROM focus_sessions WHERE status='completed' AND day=?", localDay(now)))!.minutes, activeDays, streak: streak(activeDays, localDay(now)), session: await this.db.getFirstAsync<Session>("SELECT * FROM focus_sessions WHERE status IN ('running','paused') LIMIT 1"), plants: await this.db.getAllAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE forest_at IS NULL ORDER BY area_id,slot'), forest: await this.db.getAllAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE forest_at IS NOT NULL ORDER BY forest_at DESC,id'), areas: await this.db.getAllAsync<GardenArea>('SELECT * FROM garden_areas ORDER BY id'), ownedItems: (await this.db.getAllAsync<{
                item_id: string;
            }>('SELECT DISTINCT item_id FROM shop_purchases')).map(i => i.item_id), unlocks: (await this.db.getAllAsync<{
                id: string;
            }>('SELECT id FROM unlock_achievements')).map(i => i.id), history: await this.db.getAllAsync<Session>("SELECT * FROM focus_sessions WHERE status IN ('completed','cancelled') ORDER BY completed_at DESC LIMIT 100"), settings: Object.fromEntries((await this.db.getAllAsync<{
                key: string;
                value: string;
            }>('SELECT * FROM app_settings')).map(s => [s.key, s.value])) };
    }
    async start(minutes: number, task = '', now = Date.now(), id = newId()) {
        if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120)
            throw new Error('Choose 1–120 whole minutes.');
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            if (await tx.getFirstAsync("SELECT id FROM focus_sessions WHERE status IN ('running','paused')"))
                throw new Error('Finish or end the existing session first.');
            await this.ensureGrowingSelection(tx);
            await tx.runAsync("INSERT INTO focus_sessions(id,status,planned_seconds,started_at,last_started_at,deadline,task) VALUES(?,'running',?,?,?,?,?)", id, minutes * 60, now, now, now + minutes * 60000, task.trim().slice(0, 90));
            await this.recordGrowthPlan(tx, id);
            const quote = await tx.getFirstAsync<{
                value: string;
            }>("SELECT value FROM app_settings WHERE key='quote_index'");
            await setting(tx, 'quote_index', String((Math.max(0, Number(quote?.value) || 0) + 1) % 8));
        });
        return id;
    }
    private async finish(tx: Connection, s: Session, now: number) {
        const result = await tx.runAsync("UPDATE focus_sessions SET status='completed',elapsed_seconds=planned_seconds,completed_at=?,day=?,deadline=NULL,last_started_at=NULL WHERE id=? AND status IN ('running','paused')", s.deadline ?? now, localDay(s.deadline ?? now), s.id);
        if (!result.changes)
            return false;
        const minutes = rewardForSeconds(s.planned_seconds);
        await tx.runAsync('INSERT INTO wallet_transactions(id,source_key,amount,reason,created_at) VALUES(?,?,?,?,?)', newId(), `focus:${s.id}`, minutes, 'Completed focus session', now);
        await tx.runAsync('UPDATE user_statistics SET total_minutes=total_minutes+?,xp=xp+? WHERE id=1', minutes, minutes);
        const selected = await tx.getFirstAsync<{
            selected_plant_id: string | null;
        }>('SELECT selected_plant_id FROM user_statistics WHERE id=1');
        const target = s.session_tree_kind ? null : selected?.selected_plant_id ?? s.growth_plant_id;
        await this.growBatch(tx, { ...s, growth_plant_id: target }, Math.max(0, minutes - s.growth_baseline), now);
        if (target)
            await tx.runAsync('UPDATE focus_sessions SET growth_plant_id=? WHERE id=?', target, s.id);
        await this.unlock(tx, now);
        await this.unlockAreas(tx, now);
        await this.ensureGrowingSelection(tx);
        await setting(tx, 'break_until', String((s.deadline ?? now) + 300000));
        return true;
    }
    async recover(now = Date.now()) {
        let completed = false;
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            const s = await tx.getFirstAsync<Session>("SELECT * FROM focus_sessions WHERE status='running'");
            if (s && remainingSeconds(s, now) === 0)
                completed = await this.finish(tx, s, now);
        });
        return completed;
    }
    async pause(now = Date.now()) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            const s = await tx.getFirstAsync<Session>("SELECT * FROM focus_sessions WHERE status='running'");
            if (!s)
                return;
            if (remainingSeconds(s, now) === 0) {
                await this.finish(tx, s, now);
                return;
            }
            const elapsed = s.planned_seconds - remainingSeconds(s, now);
            await tx.runAsync("UPDATE focus_sessions SET status='paused',elapsed_seconds=?,last_started_at=NULL,deadline=NULL WHERE id=?", elapsed, s.id);
        });
    }
    async resume(now = Date.now()) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            const s = await tx.getFirstAsync<Session>("SELECT * FROM focus_sessions WHERE status='paused'");
            if (s)
                await tx.runAsync("UPDATE focus_sessions SET status='running',last_started_at=?,deadline=? WHERE id=?", now, now + (s.planned_seconds - s.elapsed_seconds) * 1000, s.id);
        });
    }
    async cancel(now = Date.now()) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            const s = await tx.getFirstAsync<Session>("SELECT * FROM focus_sessions WHERE status IN ('running','paused')");
            if (!s)
                return;
            if (s.status === 'running' && !remainingSeconds(s, now)) {
                await this.finish(tx, s, now);
                return;
            }
            await tx.runAsync("UPDATE focus_sessions SET status='cancelled',elapsed_seconds=?,completed_at=?,day=?,last_started_at=NULL,deadline=NULL WHERE id=?", s.planned_seconds - remainingSeconds(s, now), now, localDay(now), s.id);
        });
    }
    async applyBlockerExit(exit: BlockerExit) {
        if (!exit || typeof exit.sessionId !== 'string' || !Number.isFinite(exit.endedAt))
            throw new Error('Invalid emergency exit.');
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            const session = await tx.getFirstAsync<Session>("SELECT * FROM focus_sessions WHERE id=? AND status IN ('running','paused')", exit.sessionId);
            if (!session)
                return;
            const at = Math.max(session.started_at, Math.min(exit.endedAt, session.deadline ?? exit.endedAt));
            await tx.runAsync("UPDATE focus_sessions SET status='cancelled',elapsed_seconds=?,completed_at=?,day=?,last_started_at=NULL,deadline=NULL WHERE id=?", session.planned_seconds - remainingSeconds(session, at), at, localDay(at), session.id);
        });
    }
    async configureBlocking(config: BlockingConfig) {
        const validated = validateBlockingConfig(config);
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            await setting(tx, BLOCKING_SETTING, JSON.stringify(validated));
        });
    }
    async setSetting(key: string, value: string) { await setting(this.db, key, value); }
    private async assertRest(tx: Connection) {
        if (await tx.getFirstAsync("SELECT id FROM focus_sessions WHERE status='running'"))
            throw new Error('Pause or finish your focus session first.');
    }
    async purchase(itemId: string, requestId: string, now = Date.now(), targetAreaId?: number) {
        const item = CATALOG.find(i => i.id === itemId);
        if (!item || item.kind === 'preview')
            throw new Error('This item is a preview only.');
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            if (await tx.getFirstAsync('SELECT id FROM shop_purchases WHERE id=?', requestId))
                return;
            await this.unlock(tx, now);
            if (!await tx.getFirstAsync('SELECT id FROM unlock_achievements WHERE id=?', itemId))
                throw new Error('Keep focusing to unlock this item.');
            if (!AREA_ITEMS.includes(itemId) && ['accessory', 'decoration'].includes(item.kind) && await tx.getFirstAsync('SELECT id FROM shop_purchases WHERE item_id=?', itemId))
                throw new Error('You already own this item.');
            if (item.kind === 'plant' && await tx.getFirstAsync('SELECT id FROM owned_plants WHERE catalog_id=?', itemId))
                throw new Error('You already own this plant type. Choose Grow again.');
            if (await this.balance(tx) < item.price)
                throw new Error(`You need ${item.price} Farm Coins for this item.`);
            let areaId = 0;
            if (AREA_ITEMS.includes(itemId)) {
                areaId = targetAreaId ?? Number((await tx.getFirstAsync<{
                    value: string;
                }>("SELECT value FROM app_settings WHERE key='garden_area'"))?.value || 0);
                if (!await tx.getFirstAsync('SELECT id FROM garden_areas WHERE id=?', areaId))
                    throw new Error('Unlock this land first.');
                if ((areaId === 0 && itemId === 'cottage') || await tx.getFirstAsync('SELECT item_id FROM area_decorations WHERE area_id=? AND item_id=?', areaId, itemId))
                    throw new Error('This land already owns this house.');
            }
            if (item.kind === 'plant') {
                const preferred = Number((await tx.getFirstAsync<{
                    value: string;
                }>("SELECT value FROM app_settings WHERE key='garden_area'"))?.value || 0);
                areaId = (await this.nextPlot(tx, preferred, now)).areaId;
            }
            await tx.runAsync('INSERT INTO shop_purchases(id,item_id,created_at) VALUES(?,?,?)', requestId, itemId, now);
            await tx.runAsync('INSERT INTO wallet_transactions(id,source_key,amount,reason,created_at) VALUES(?,?,?,?,?)', newId(), `purchase:${requestId}`, -item.price, item.name, now);
            if (item.kind === 'plant') {
                const plantId = `plant:${requestId}`;
                await tx.runAsync('INSERT INTO owned_plants(id,catalog_id,required_minutes,slot,area_id) VALUES(?,?,?,?,?)', plantId, itemId, item.growth!, null, areaId);
                await this.ensureGrowingSelection(tx);
            }
            if (AREA_ITEMS.includes(itemId))
                await tx.runAsync('INSERT INTO area_decorations VALUES(?,?)', areaId, itemId);
            if (item.kind === 'food')
                await tx.runAsync('UPDATE pet_pantry SET food_stock=food_stock+1 WHERE species=?', itemId === 'dog-food' ? 'dog' : 'cat');
        });
    }
    async growAgain(kind: string) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            if (!CATALOG.find(i => i.id === kind)?.plant || !await tx.getFirstAsync('SELECT id FROM owned_plants WHERE catalog_id=?', kind))
                throw new Error('Unlock and purchase this plant first.');
            if (await tx.getFirstAsync("SELECT id FROM focus_sessions WHERE status='paused'"))
                throw new Error('Finish or cancel your paused session before changing plant type.');
            let seed = await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE catalog_id=? AND growth_minutes<required_minutes LIMIT 1', kind);
            if (!seed) {
                const area = Number((await tx.getFirstAsync<{
                    value: string;
                }>("SELECT value FROM app_settings WHERE key='garden_area'"))?.value ?? 0);
                const id = `regrow:${newId()}`;
                await tx.runAsync('INSERT INTO owned_plants(id,catalog_id,required_minutes,area_id) VALUES(?,?,?,?)', id, kind, PLANT_GROWTH_MINUTES, area);
                seed = (await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE id=?', id))!;
            }
            await tx.runAsync('UPDATE user_statistics SET selected_plant_id=? WHERE id=1', seed.id);
        });
    }
    async selectPlant(id: string) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            const plant = await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE id=?', id);
            if (!plant)
                throw new Error('Plant not found.');
            if (plant.growth_minutes >= plant.required_minutes)
                throw new Error('This plant is mature. Choose a seed or a growing plant.');
            await tx.runAsync('UPDATE user_statistics SET selected_plant_id=? WHERE id=1', id);
            await tx.runAsync("UPDATE focus_sessions SET growth_plant_id=? WHERE status='paused' AND session_tree_kind IS NULL", id);
        });
    }
    async collectPlant(id: string) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            const p = await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE id=?', id);
            if (!p || p.growth_minutes < p.required_minutes)
                throw new Error('This plant is still growing.');
            await tx.runAsync('UPDATE owned_plants SET collected=1 WHERE id=?', id);
        });
    }
    async sendToForest(id: string, now = Date.now()) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            const plant = await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE id=?', id);
            if (!plant)
                throw new Error('Plant not found.');
            if (plant.forest_at != null)
                return;
            if (plant.growth_minutes < plant.required_minutes)
                throw new Error('Finish growing this plant before moving it to the Great Forest.');
            await tx.runAsync('UPDATE owned_plants SET slot=NULL,forest_at=? WHERE id=?', now, id);
            await this.ensureGrowingSelection(tx);
        });
    }
    async movePlant(id: string, slot: number) {
        if (!Number.isInteger(slot) || slot < 0 || slot >= LAND_UNLOCK.plots)
            throw new Error('Choose a garden spot.');
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            const p = await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE id=?', id);
            if (!p)
                throw new Error('Plant not found.');
            if (p.forest_at != null)
                throw new Error('Great Forest plants stay there permanently and cannot return to a garden.');
            if (p.growth_minutes < p.required_minutes)
                throw new Error('Your plant is still growing on Home. Arrange it once it is fully grown.');
            const other = await tx.getFirstAsync<OwnedPlant>('SELECT * FROM owned_plants WHERE area_id=? AND slot=?', p.area_id, slot);
            await tx.runAsync('UPDATE owned_plants SET slot=NULL WHERE id=?', id);
            if (other && other.id !== id)
                await tx.runAsync('UPDATE owned_plants SET slot=? WHERE id=?', p.slot, other.id);
            await tx.runAsync('UPDATE owned_plants SET slot=? WHERE id=?', slot, id);
            await this.unlockAreas(tx, Date.now());
        });
    }
    async buyPet(species: 'cat' | 'dog', areaId: number, name: string, requestId: string, now = Date.now()) {
        if (species !== 'cat' && species !== 'dog')
            throw new Error('Choose a cat or dog.');
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            if (await tx.getFirstAsync('SELECT id FROM shop_purchases WHERE id=?', requestId))
                return;
            if (!await tx.getFirstAsync('SELECT id FROM garden_areas WHERE id=?', areaId))
                throw new Error('Unlock this land before buying pets for it.');
            const count = (await tx.getFirstAsync<{
                n: number;
            }>('SELECT COUNT(*) n FROM farm_pets WHERE area_id=? AND species=?', areaId, species))!.n;
            if (count >= (species === 'cat' ? PETS.maxCats : PETS.maxDogs))
                throw new Error(`This land has its maximum number of ${species}s.`);
            const price = species === 'cat' ? PETS.catPrice : PETS.dogPrice;
            if (await this.balance(tx) < price)
                throw new Error(`You need ${price} Farm Coins for this pet.`);
            const appearance = species === 'dog' ? 'pip' : count === 0 ? 'miso' : count === 1 ? 'butter' : 'olive';
            await tx.runAsync('INSERT INTO farm_pets VALUES(?,?,?,?,?,?,NULL)', `pet:${requestId}`, name.trim().slice(0, 24) || (species === 'cat' ? 'Mochi' : 'Biscuit'), species, areaId, appearance, localDay(now));
            await tx.runAsync('INSERT INTO shop_purchases VALUES(?,?,?)', requestId, `pet-${species}`, now);
            await tx.runAsync('INSERT INTO wallet_transactions VALUES(?,?,?,?,?)', newId(), `pet-buy:${requestId}`, -price, `New ${species} for land ${areaId + 1}`, now);
        });
    }
    async renamePet(id: string, name: string) {
        if (!name.trim())
            throw new Error('Give your pet a name.');
        await this.db.withExclusiveTransactionAsync(async (tx) => { await this.assertRest(tx); await tx.runAsync('UPDATE farm_pets SET name=? WHERE id=?', name.trim().slice(0, 24), id); });
    }
    async feedPet(id: string, now = Date.now()) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            const pet = await tx.getFirstAsync<FarmPet>('SELECT p.*,s.food_stock FROM farm_pets p JOIN pet_pantry s ON p.species=s.species WHERE p.id=?', id);
            if (!pet)
                throw new Error('Pet not found.');
            const today = localDay(now);
            if (pet.last_fed_day === today)
                throw new Error('Already fed today. Save the next serving for tomorrow.');
            if ((await tx.getFirstAsync<{
                value: string;
            }>("SELECT value FROM app_settings WHERE key='vacation'"))?.value === 'true')
                throw new Error('Care is paused in vacation mode.');
            if (petCare(pet, today).sick)
                throw new Error('Your pet needs recovery first. Basic recovery is free if coins are low.');
            if (pet.food_stock)
                await tx.runAsync('UPDATE pet_pantry SET food_stock=food_stock-1 WHERE species=?', pet.species);
            else {
                if (await this.balance(tx) < CARE.dailyFoodCost)
                    throw new Error('Daily food costs 20 coins. You can pause care with vacation mode.');
                await tx.runAsync('INSERT INTO wallet_transactions VALUES(?,?,?,?,?)', newId(), `feed:${id}:${today}`, -CARE.dailyFoodCost, `Daily ${pet.species} food`, now);
            }
            await tx.runAsync('UPDATE farm_pets SET last_fed_day=? WHERE id=?', today, id);
            await tx.runAsync("INSERT INTO pet_care_events VALUES(?,?,'feed',?)", newId(), id, today);
        });
    }
    async treatPet(id: string, now = Date.now()) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            const pet = await tx.getFirstAsync<FarmPet>('SELECT * FROM farm_pets WHERE id=?', id);
            if (!pet)
                throw new Error('Pet not found.');
            if ((await tx.getFirstAsync<{
                value: string;
            }>("SELECT value FROM app_settings WHERE key='vacation'"))?.value === 'true')
                throw new Error('Care is paused in vacation mode.');
            const today = localDay(now);
            if (!petCare(pet, today).sick)
                throw new Error('Your pet is healthy.');
            const charge = await this.balance(tx) >= CARE.vetCost ? CARE.vetCost : 0;
            await tx.runAsync('INSERT INTO wallet_transactions VALUES(?,?,?,?,?)', newId(), `vet:${id}:${today}`, -charge, charge ? 'Veterinary treatment' : 'Free basic recovery', now);
            await tx.runAsync('UPDATE farm_pets SET last_fed_day=? WHERE id=?', today, id);
            await tx.runAsync("INSERT INTO pet_care_events VALUES(?,?,'recovery',?)", newId(), id, today);
        });
    }
    async vacation(enabled: boolean, now = Date.now()) {
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            await this.assertRest(tx);
            const start = await tx.getFirstAsync<{
                value: string;
            }>("SELECT value FROM app_settings WHERE key='vacation_started'");
            const on = (await tx.getFirstAsync<{
                value: string;
            }>("SELECT value FROM app_settings WHERE key='vacation'"))?.value === 'true';
            if (on === enabled)
                return;
            const today = localDay(now);
            if (enabled)
                await setting(tx, 'vacation_started', today);
            else if (start) {
                for (const pet of await tx.getAllAsync<FarmPet>('SELECT * FROM farm_pets')) {
                    const from = start.value > pet.adopted_day ? start.value : pet.adopted_day;
                    const days = Math.max(0, daysBetween(from, today));
                    await tx.runAsync('UPDATE farm_pets SET last_fed_day=?,adopted_day=? WHERE id=?', pet.last_fed_day ? shiftDay(pet.last_fed_day, days) : null, pet.last_fed_day ? pet.adopted_day : shiftDay(pet.adopted_day, days), pet.id);
                }
            }
            await setting(tx, 'vacation', String(enabled));
        });
    }
    async importLegacy(raw: unknown) {
        if (await this.db.getFirstAsync("SELECT key FROM app_settings WHERE key='legacy_import_v1'"))
            return;
        const legacy = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
        await this.db.withExclusiveTransactionAsync(async (tx) => {
            if (await tx.getFirstAsync("SELECT key FROM app_settings WHERE key='legacy_import_v1'"))
                return;
            if (typeof legacy.nickname === 'string')
                await setting(tx, 'nickname', legacy.nickname.toLowerCase() === 'ammulu' ? 'ammuluu' : legacy.nickname.slice(0, 24));
            if (typeof legacy.quoteIndex === 'number' && Number.isSafeInteger(legacy.quoteIndex))
                await setting(tx, 'quote_index', String(Math.max(0, legacy.quoteIndex) % 8));
            if (typeof legacy.farmDockCollapsed === 'boolean')
                await setting(tx, 'farmDockCollapsed', String(legacy.farmDockCollapsed));
            const sessions = Array.isArray(legacy.sessions) ? legacy.sessions : [];
            for (const record of sessions) {
                if (!record || typeof record !== 'object')
                    continue;
                const e = record as Record<string, unknown>;
                if (typeof e.id !== 'string' || typeof e.startedAt !== 'number' || typeof e.endedAt !== 'number' || typeof e.focusedSeconds !== 'number' || !Number.isFinite(e.focusedSeconds) || e.focusedSeconds <= 0)
                    continue;
                const actual = Math.min(7200, Math.floor(e.focusedSeconds));
                const done = e.status === 'completed' && actual >= 60;
                const seconds = done ? Math.floor(actual / 60) * 60 : Math.max(60, Math.ceil(actual / 60) * 60);
                const id = `legacy:${e.id}`;
                const result = await tx.runAsync('INSERT OR IGNORE INTO focus_sessions(id,status,planned_seconds,elapsed_seconds,started_at,completed_at,day,task) VALUES(?,?,?,?,?,?,?,?)', id, done ? 'completed' : 'cancelled', seconds, Math.min(actual, seconds), e.startedAt, e.endedAt, localDay(e.endedAt), typeof e.task === 'string' ? e.task.slice(0, 90) : '');
                if (done && result.changes) {
                    const minutes = seconds / 60;
                    await tx.runAsync('UPDATE user_statistics SET total_minutes=total_minutes+?,xp=xp+? WHERE id=1', minutes, minutes);
                    await tx.runAsync('INSERT OR IGNORE INTO wallet_transactions(id,source_key,amount,reason,created_at) VALUES(?,?,?,?,?)', newId(), `focus:${id}`, minutes, 'Imported completed focus', e.endedAt);
                }
            }
            const farm = legacy.farm as Record<string, unknown> | undefined;
            if (farm && ['apple', 'orange', 'peach'].includes(String(farm.kind)) && typeof farm.seconds === 'number' && Number.isFinite(farm.seconds)) {
                const growth = Math.min(25, Math.max(0, Math.floor(farm.seconds / 60)));
                await tx.runAsync("INSERT OR IGNORE INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,legacy_kind) VALUES('legacy-tree','apple',?,25,?,?)", growth, growth >= 25 ? 4 : null, String(farm.kind));
                await tx.runAsync("UPDATE user_statistics SET selected_plant_id=COALESCE(selected_plant_id,'legacy-tree') WHERE id=1");
            }
            const timer = legacy.timer as Record<string, unknown> | undefined;
            if (timer && timer.mode === 'focus' && timer.sessionId && typeof timer.remaining === 'number' && Number.isFinite(timer.remaining)) {
                const durations = timer.durations as Record<string, unknown> | undefined;
                const minutes = typeof durations?.focus === 'number' ? durations.focus : 25;
                const planned = Math.max(60, Math.min(7200, Math.floor(minutes) * 60));
                const remaining = Math.max(1, Math.min(planned, Math.ceil(timer.remaining)));
                const deadline = typeof timer.deadline === 'number' && Number.isFinite(timer.deadline) ? timer.deadline : null;
                const running = timer.running === true && deadline !== null;
                const now = Date.now();
                await tx.runAsync('INSERT OR IGNORE INTO focus_sessions(id,status,planned_seconds,elapsed_seconds,started_at,last_started_at,deadline,task,growth_baseline) VALUES(?,?,?,?,?,?,?,?,?)', `legacy-live:${String(timer.sessionId)}`, running ? 'running' : 'paused', planned, planned - remaining, typeof timer.startedAt === 'number' ? timer.startedAt : now, running ? now : null, running ? deadline : null, typeof timer.focusTask === 'string' ? timer.focusTask.slice(0, 90) : '', farm?.creditedId === timer.sessionId && typeof farm.creditedSeconds === 'number' ? Math.floor(farm.creditedSeconds / 60) : 0);
            }
            await this.unlock(tx, Date.now());
            await setting(tx, 'legacy_import_v1', '1');
        });
    }
}

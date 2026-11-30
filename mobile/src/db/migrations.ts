import type { Database } from './port.ts';
import { localDay } from '../domain/rules.ts';
import { CATALOG, PETS, CARE, PLANT_GROWTH_MINUTES } from '../domain/catalog.ts';
export async function migrate(db: Database) {
    await db.execAsync('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
    const version = await db.getFirstAsync<{
        user_version: number;
    }>('PRAGMA user_version');
    if ((version?.user_version ?? 0) > 11)
        throw new Error('This database needs a newer version of Focus Farm. Your data has not been changed.');
    if (!version?.user_version)
        await db.withExclusiveTransactionAsync(async (tx) => {
            await tx.execAsync(`
CREATE TABLE IF NOT EXISTS focus_sessions(id TEXT PRIMARY KEY,status TEXT NOT NULL CHECK(status IN ('running','paused','completed','cancelled')),planned_seconds INTEGER NOT NULL CHECK(planned_seconds BETWEEN 60 AND 7200),elapsed_seconds INTEGER NOT NULL DEFAULT 0,started_at INTEGER NOT NULL,last_started_at INTEGER,deadline INTEGER,completed_at INTEGER,day TEXT,task TEXT NOT NULL DEFAULT '',growth_baseline INTEGER NOT NULL DEFAULT 0);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_session ON focus_sessions((1)) WHERE status IN ('running','paused');
CREATE TABLE IF NOT EXISTS user_statistics(id INTEGER PRIMARY KEY CHECK(id=1),total_minutes INTEGER NOT NULL DEFAULT 0 CHECK(total_minutes>=0),xp INTEGER NOT NULL DEFAULT 0 CHECK(xp>=0),selected_plant_id TEXT);
CREATE TABLE IF NOT EXISTS wallet_transactions(id TEXT PRIMARY KEY,source_key TEXT UNIQUE NOT NULL,amount INTEGER NOT NULL,reason TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS plant_catalog(id TEXT PRIMARY KEY,name TEXT NOT NULL,growth_requirement INTEGER NOT NULL,price INTEGER NOT NULL,unlock_minutes INTEGER NOT NULL,unlock_days INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS owned_plants(id TEXT PRIMARY KEY,catalog_id TEXT NOT NULL REFERENCES plant_catalog(id),growth_minutes INTEGER NOT NULL DEFAULT 0,required_minutes INTEGER NOT NULL,slot INTEGER UNIQUE CHECK(slot IS NULL OR slot BETWEEN 0 AND 8),collected INTEGER NOT NULL DEFAULT 0,legacy_kind TEXT);
CREATE TABLE IF NOT EXISTS cat_profiles(id TEXT PRIMARY KEY CHECK(id='kitten'),name TEXT NOT NULL,adopted_day TEXT NOT NULL,last_fed_day TEXT NOT NULL,food_stock INTEGER NOT NULL DEFAULT 0 CHECK(food_stock>=0));
CREATE TABLE IF NOT EXISTS cat_care_events(id TEXT PRIMARY KEY,cat_id TEXT NOT NULL REFERENCES cat_profiles(id),kind TEXT NOT NULL,day TEXT NOT NULL,UNIQUE(cat_id,kind,day));
CREATE TABLE IF NOT EXISTS shop_purchases(id TEXT PRIMARY KEY,item_id TEXT NOT NULL,created_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS unlock_achievements(id TEXT PRIMARY KEY,earned_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS app_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
INSERT OR IGNORE INTO user_statistics(id) VALUES(1);
PRAGMA user_version=1;`);
        });
    if ((version?.user_version ?? 0) < 2)
        await db.withExclusiveTransactionAsync(async (tx) => {
            await tx.execAsync(`
CREATE TABLE garden_areas(id INTEGER PRIMARY KEY,name TEXT NOT NULL,unlocked_at INTEGER NOT NULL);
INSERT INTO garden_areas VALUES(0,'Cottage garden',0);
ALTER TABLE owned_plants RENAME TO owned_plants_v1;
CREATE TABLE owned_plants(id TEXT PRIMARY KEY,catalog_id TEXT NOT NULL REFERENCES plant_catalog(id),growth_minutes INTEGER NOT NULL DEFAULT 0,required_minutes INTEGER NOT NULL,slot INTEGER CHECK(slot IS NULL OR slot BETWEEN 0 AND 8),collected INTEGER NOT NULL DEFAULT 0,legacy_kind TEXT,area_id INTEGER NOT NULL DEFAULT 0 REFERENCES garden_areas(id),UNIQUE(area_id,slot));
INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,collected,legacy_kind) SELECT id,catalog_id,growth_minutes,required_minutes,slot,collected,legacy_kind FROM owned_plants_v1;
DROP TABLE owned_plants_v1;
CREATE TABLE dog_profiles(id TEXT PRIMARY KEY CHECK(id='dog'),name TEXT NOT NULL,adopted_day TEXT NOT NULL,last_fed_day TEXT NOT NULL,food_stock INTEGER NOT NULL DEFAULT 0 CHECK(food_stock>=0));
CREATE TABLE dog_care_events(id TEXT PRIMARY KEY,dog_id TEXT NOT NULL REFERENCES dog_profiles(id),kind TEXT NOT NULL,day TEXT NOT NULL,UNIQUE(dog_id,kind,day));
PRAGMA user_version=2;`);
        });
    if ((version?.user_version ?? 0) < 3)
        await db.withExclusiveTransactionAsync(async (tx) => {
            await tx.execAsync(`
CREATE TABLE IF NOT EXISTS farm_pets(id TEXT PRIMARY KEY,name TEXT NOT NULL,species TEXT NOT NULL CHECK(species IN ('cat','dog')),area_id INTEGER NOT NULL REFERENCES garden_areas(id),appearance TEXT NOT NULL CHECK(appearance IN ('miso','butter','olive','pip')),adopted_day TEXT NOT NULL,last_fed_day TEXT);
CREATE TABLE IF NOT EXISTS pet_pantry(species TEXT PRIMARY KEY CHECK(species IN ('cat','dog')),food_stock INTEGER NOT NULL CHECK(food_stock>=0));
CREATE TABLE IF NOT EXISTS pet_care_events(id TEXT PRIMARY KEY,pet_id TEXT NOT NULL REFERENCES farm_pets(id),kind TEXT NOT NULL,day TEXT NOT NULL,UNIQUE(pet_id,kind,day));`);
            const initialized = await tx.getFirstAsync("SELECT key FROM app_settings WHERE key='farm_pets_initialized_v1'");
            if (!initialized) {
                const today = localDay();
                const cat = await tx.getFirstAsync<{
                    name: string;
                    adopted_day: string;
                    last_fed_day: string;
                    food_stock: number;
                }>('SELECT * FROM cat_profiles');
                const dog = await tx.getFirstAsync<{
                    name: string;
                    adopted_day: string;
                    last_fed_day: string;
                    food_stock: number;
                }>('SELECT * FROM dog_profiles');
                await tx.runAsync("INSERT OR IGNORE INTO farm_pets VALUES('miso',?,'cat',0,'miso',?,?)", cat?.name ?? 'Miso', cat?.adopted_day ?? today, cat?.last_fed_day ?? null);
                await tx.runAsync("INSERT OR IGNORE INTO farm_pets VALUES('butter','Butter','cat',0,'butter',?,NULL)", today);
                await tx.runAsync("INSERT OR IGNORE INTO farm_pets VALUES('pip',?,'dog',0,'pip',?,?)", dog?.name ?? 'Pip', dog?.adopted_day ?? today, dog?.last_fed_day ?? null);
                await tx.runAsync("INSERT OR IGNORE INTO pet_pantry VALUES('cat',?)", cat?.food_stock ?? PETS.starterFood);
                await tx.runAsync("INSERT OR IGNORE INTO pet_pantry VALUES('dog',?)", dog?.food_stock ?? PETS.starterFood);
                await tx.execAsync("INSERT OR IGNORE INTO pet_care_events SELECT id,'miso',kind,day FROM cat_care_events; INSERT OR IGNORE INTO pet_care_events SELECT id,'pip',kind,day FROM dog_care_events;");
                await tx.runAsync("INSERT INTO app_settings(key,value) VALUES('farm_pets_initialized_v1','true')");
            }
            await tx.execAsync('PRAGMA user_version=3');
        });
    if ((version?.user_version ?? 0) < 4)
        await db.withExclusiveTransactionAsync(async (tx) => {
            await tx.execAsync(`CREATE TABLE IF NOT EXISTS area_decorations(area_id INTEGER NOT NULL REFERENCES garden_areas(id),item_id TEXT NOT NULL CHECK(item_id='cottage'),PRIMARY KEY(area_id,item_id)); PRAGMA user_version=4;`);
        });
    if ((version?.user_version ?? 0) < 5)
        await db.withExclusiveTransactionAsync(async (tx) => {
            await tx.execAsync(`ALTER TABLE focus_sessions ADD COLUMN growth_plant_id TEXT;
ALTER TABLE focus_sessions ADD COLUMN session_tree_kind TEXT;
ALTER TABLE focus_sessions ADD COLUMN session_tree_area INTEGER;
ALTER TABLE focus_sessions ADD COLUMN session_tree_required INTEGER;
PRAGMA user_version=5;`);
        });
    if ((version?.user_version ?? 0) < 6)
        await db.withExclusiveTransactionAsync(async (tx) => {
            const overflow = await tx.getAllAsync<{
                id: string;
                catalog_id: string;
                area_id: number;
                growth_minutes: number;
            }>('SELECT id,catalog_id,area_id,growth_minutes FROM owned_plants WHERE growth_minutes>?', PLANT_GROWTH_MINUTES);
            if (overflow.length)
                await tx.runAsync("INSERT OR REPLACE INTO app_settings(key,value) VALUES('growth_v6_pending',?)", JSON.stringify(overflow.map(p => ({ id: p.id, kind: p.catalog_id, area: p.area_id, minutes: p.growth_minutes - PLANT_GROWTH_MINUTES }))));
            await tx.runAsync('UPDATE owned_plants SET required_minutes=?,growth_minutes=MIN(growth_minutes,?)', PLANT_GROWTH_MINUTES, PLANT_GROWTH_MINUTES);
            await tx.runAsync('UPDATE plant_catalog SET growth_requirement=?', PLANT_GROWTH_MINUTES);
            await tx.runAsync("UPDATE focus_sessions SET session_tree_required=? WHERE status IN ('running','paused') AND session_tree_kind IS NOT NULL", PLANT_GROWTH_MINUTES);
            await tx.execAsync('PRAGMA user_version=6');
        });
    if ((version?.user_version ?? 0) < 7)
        await db.withExclusiveTransactionAsync(async (tx) => {
            await tx.execAsync('UPDATE owned_plants SET slot=NULL WHERE growth_minutes<required_minutes; PRAGMA user_version=7;');
        });
    if ((version?.user_version ?? 0) < 8)
        await db.withExclusiveTransactionAsync(async (tx) => {
            await tx.execAsync(`ALTER TABLE garden_areas ADD COLUMN unlock_focus_xp INTEGER NOT NULL DEFAULT 0;
ALTER TABLE garden_areas ADD COLUMN unlock_active_days INTEGER NOT NULL DEFAULT 0;`);
            const xp = (await tx.getFirstAsync<{
                xp: number;
            }>('SELECT xp FROM user_statistics WHERE id=1'))!.xp;
            const days = (await tx.getAllAsync<{
                day: string;
            }>("SELECT day FROM focus_sessions WHERE status='completed' AND day IS NOT NULL GROUP BY day HAVING SUM(planned_seconds)/60>=20")).length;
            await tx.runAsync('UPDATE garden_areas SET unlock_focus_xp=?,unlock_active_days=? WHERE id>0', xp, days);
            await tx.execAsync('PRAGMA user_version=8');
        });
    if ((version?.user_version ?? 0) < 9)
        await db.withExclusiveTransactionAsync(async (tx) => {
            // Recompute old baselines using qualifying minutes earned before each actual unlock.
            // Hour-long days earned after that unlock remain progress toward the next land.
            const areas = await tx.getAllAsync<{
                id: number;
                unlocked_at: number;
            }>('SELECT id,unlocked_at FROM garden_areas WHERE id>0');
            for (const area of areas) {
                const before = (await tx.getAllAsync<{
                    day: string;
                }>("SELECT day FROM focus_sessions WHERE status='completed' AND day IS NOT NULL AND completed_at<=? GROUP BY day HAVING SUM(planned_seconds)/60>=?", area.unlocked_at, CARE.activeMinutes)).length;
                await tx.runAsync('UPDATE garden_areas SET unlock_active_days=? WHERE id=?', before, area.id);
            }
            await tx.execAsync('PRAGMA user_version=9');
        });
    if ((version?.user_version ?? 0) < 10)
        await db.withExclusiveTransactionAsync(async (tx) => {
            await tx.execAsync(`CREATE TABLE owned_plants_v10(id TEXT PRIMARY KEY,catalog_id TEXT NOT NULL REFERENCES plant_catalog(id),growth_minutes INTEGER NOT NULL DEFAULT 0,required_minutes INTEGER NOT NULL,slot INTEGER CHECK(slot IS NULL OR slot BETWEEN 0 AND 14),collected INTEGER NOT NULL DEFAULT 0,legacy_kind TEXT,area_id INTEGER NOT NULL DEFAULT 0 REFERENCES garden_areas(id),UNIQUE(area_id,slot));
INSERT INTO owned_plants_v10 SELECT id,catalog_id,growth_minutes,required_minutes,slot,collected,legacy_kind,area_id FROM owned_plants;
DROP TABLE owned_plants;
ALTER TABLE owned_plants_v10 RENAME TO owned_plants;
CREATE TABLE area_decorations_v10(area_id INTEGER NOT NULL REFERENCES garden_areas(id),item_id TEXT NOT NULL CHECK(item_id IN ('cottage','luxury-house','dog-house')),PRIMARY KEY(area_id,item_id));
INSERT INTO area_decorations_v10 SELECT * FROM area_decorations;
DROP TABLE area_decorations;
ALTER TABLE area_decorations_v10 RENAME TO area_decorations;
PRAGMA user_version=10;`);
        });
    if ((version?.user_version ?? 0) < 11)
        await db.withExclusiveTransactionAsync(async (tx) => {
            const columns = await tx.getAllAsync<{
                name: string;
            }>('PRAGMA table_info(owned_plants)');
            if (!columns.some(c => c.name === 'forest_at'))
                await tx.execAsync('ALTER TABLE owned_plants ADD COLUMN forest_at INTEGER;');
            await tx.execAsync(`CREATE INDEX IF NOT EXISTS forest_plants ON owned_plants(forest_at);
CREATE TRIGGER IF NOT EXISTS forest_is_permanent BEFORE UPDATE OF slot,area_id,forest_at ON owned_plants
WHEN OLD.forest_at IS NOT NULL AND (NEW.slot IS NOT NULL OR NEW.area_id != OLD.area_id OR NEW.forest_at IS NOT OLD.forest_at)
BEGIN SELECT RAISE(ABORT,'Great Forest plants cannot return to a garden'); END;
PRAGMA user_version=11;`);
        });
    await db.withExclusiveTransactionAsync(async (tx) => {
        for (const p of CATALOG.filter(i => i.kind === 'plant'))
            await tx.runAsync('INSERT INTO plant_catalog(id,name,growth_requirement,price,unlock_minutes,unlock_days) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,price=excluded.price,unlock_minutes=excluded.unlock_minutes,unlock_days=excluded.unlock_days', p.id, p.name, p.growth!, p.price, p.minutes, p.days);
    });
}

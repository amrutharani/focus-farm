import {LAND_PLANT_TYPES,LAND_UNLOCK,landProgress} from '../src/domain/land.ts';
import {farmLight,feedingPose,friendship,hasCottage,mealSurface} from '../src/domain/ambience.ts';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {FarmRepository} from '../src/db/repository.ts';
import {localDay,streak,rewardForSeconds,previewGrowth,growthStage,petCare,homeFocusPlant,previewGrowthBatch} from '../src/domain/rules.ts';
class TestDatabase {
 constructor(path=':memory:'){this.raw=new DatabaseSync(path);this.queue=Promise.resolve();}
 async execAsync(sql){this.raw.exec(sql);}
 async runAsync(sql,...params){return this.raw.prepare(sql).run(...params);}
 async getFirstAsync(sql,...params){return this.raw.prepare(sql).get(...params)||null;}
 async getAllAsync(sql,...params){return this.raw.prepare(sql).all(...params);}
 withExclusiveTransactionAsync(task){const run=this.queue.then(async()=>{this.raw.exec('BEGIN IMMEDIATE');try{await task(this);this.raw.exec('COMMIT');}catch(e){this.raw.exec('ROLLBACK');throw e;}});this.queue=run.catch(()=>{});return run;}
 close(){this.raw.close();}
}
const base=new Date().setHours(12,0,0,0);
async function fixture(t){const db=new TestDatabase();t.after(()=>db.close());const repo=new FarmRepository(db);await repo.initialize();return {db,repo};}
async function finish(repo,minutes=25,now=base,id=`session-${Math.random()}`){await repo.start(minutes,'Study',now,id);await repo.recover(now+minutes*60000);return id;}
async function focusDays(db,count){for(let i=0;i<count;i++) await db.runAsync("INSERT OR IGNORE INTO focus_sessions(id,status,planned_seconds,elapsed_seconds,started_at,completed_at,day) VALUES(?,'completed',3600,3600,?,?,?)",`gate-day-${i}`,base+i*86400000,base+i*86400000+3600000,localDay(base+i*86400000));}
async function fullLand(db,area=0,kinds=[...LAND_PLANT_TYPES,...Array(5).fill('apple')]){for(let i=0;i<15;i++)await db.runAsync('INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,area_id) VALUES(?,?,25,25,?,?)',`field-${area}-${i}`,kinds[i],i,area);}
test('Phase 1: timer recovers after reopening and pause excludes background time',async t=>{const {db,repo}=await fixture(t);await repo.start(25,'Read',base,'recovery');await repo.pause(base+60000);await repo.recover(base+900000);assert.equal((await repo.snapshot(base)).session.elapsed_seconds,60);await repo.resume(base+900000);const again=new FarmRepository(db);await again.recover(base+2340000);assert.equal((await again.snapshot(base)).session,null);assert.equal((await again.snapshot(base)).stats.total_minutes,25);});
test('Phase 1: cancellation receives no coins, XP or growth',async t=>{const {repo}=await fixture(t);await repo.start(25,'Read',base);await repo.cancel(base+60000);const s=await repo.snapshot(base);assert.equal(s.balance,0);assert.equal(s.stats.xp,0);assert.equal(s.history[0].status,'cancelled');});
test('Phase 1: migrations and persistent database survive close/reopen',async()=>{const dir=mkdtempSync(join(tmpdir(),'focus-farm-'));let db=new TestDatabase(join(dir,'farm.db'));let repo=new FarmRepository(db);await repo.initialize();await repo.setSetting('nickname','ammuluu');await finish(repo);db.close();db=new TestDatabase(join(dir,'farm.db'));repo=new FarmRepository(db);await repo.initialize();const s=await repo.snapshot(base);assert.equal(s.settings.nickname,'ammuluu');assert.equal(s.balance,25);assert.equal(s.history.length,1);db.close();rmSync(dir,{recursive:true});});
test('Phase 2: duplicate completion calls cannot mint duplicate rewards',async t=>{const {repo}=await fixture(t);await finish(repo,50);await Promise.all([repo.recover(base+5000000),repo.recover(base+5000000)]);const s=await repo.snapshot(base);assert.equal(s.balance,50);assert.equal(s.stats.xp,50);assert.equal(s.stats.total_minutes,50);});
test('Phase 2: atomic purchases prevent negative balance and duplicate ownership',async t=>{const {repo}=await fixture(t);await assert.rejects(repo.purchase('sunflower','no-funds'),/need 50/);await finish(repo,60);await repo.purchase('sunflower','seed-one');await repo.purchase('sunflower','seed-one');const s=await repo.snapshot(base);assert.equal(s.balance,10);assert.equal(s.plants.filter(p=>p.id==='plant:seed-one').length,1);await assert.rejects(repo.purchase('sunflower','seed-two'),/already own/);});
test('Phase 2: unlocks require actual focus totals and 60-minute active days',async t=>{const {repo}=await fixture(t);for(let i=0;i<4;i++)await finish(repo,1,base+i*60000);let s=await repo.snapshot(base);assert.equal(s.stats.total_minutes,4);assert.equal(s.activeDays.length,0);await assert.rejects(repo.purchase('tulip','locked'),/unlock/);await finish(repo,116,base+3600000);s=await repo.snapshot(base);assert.equal(s.activeDays.length,1);assert.ok(s.unlocks.includes('tulip'));await assert.rejects(repo.purchase('kitten-two','preview'),/preview/);});
test('Selected seed grows once, moves only when mature, and swaps with an existing full tree',async t=>{
 const {db,repo}=await fixture(t);await finish(repo,100);await repo.purchase('sunflower','seed-one');await db.runAsync("INSERT INTO owned_plants(id,catalog_id,required_minutes) VALUES('plant:seed-two','sunflower',25)");let s=await repo.snapshot();const adult=s.plants.find(p=>p.slot!==null),a=s.plants.find(p=>p.id==='plant:seed-one'),b=s.plants.find(p=>p.id==='plant:seed-two');
 assert.equal(a.slot,null);await assert.rejects(repo.movePlant(a.id,0),/still growing/);await repo.selectPlant(b.id);await finish(repo,25,base+7000000);s=await repo.snapshot();const grown=s.plants.find(p=>p.id===b.id);assert.equal(grown.growth_minutes,25);assert.notEqual(grown.slot,null);await repo.collectPlant(b.id);await repo.movePlant(b.id,adult.slot);s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id===b.id).slot,adult.slot);assert.equal(s.plants.find(p=>p.id===adult.id).slot,grown.slot);assert.equal(s.plants.find(p=>p.id===a.id).slot,null);
});
test('Legacy data is imported once, retains name, sessions, and tree without overwriting source',async()=>{const db=new TestDatabase();const legacy={nickname:'ammulu',sessions:[{id:'old',startedAt:base,endedAt:base+1500000,focusedSeconds:1500,status:'completed',task:'Math'}],farm:{kind:'peach',seconds:900}};const original=JSON.stringify(legacy);const repo=new FarmRepository(db);await repo.initialize(legacy);await repo.initialize(legacy);const s=await repo.snapshot(base);assert.equal(s.settings.nickname,'ammuluu');assert.equal(s.balance,25);assert.equal(s.history.length,1);assert.equal(s.plants[0].legacy_kind,'peach');assert.equal(s.plants[0].growth_minutes,15);assert.equal(JSON.stringify(legacy),original);db.close();});
test('Calendar streaks and coin rounding',()=>{assert.equal(streak(['2026-01-01','2026-01-02'],'2026-01-03'),2);assert.equal(streak(['2026-01-01'],'2026-01-03'),0);assert.equal(rewardForSeconds(59),0);assert.equal(rewardForSeconds(1500),25);});
test('Concurrent purchases cannot spend the same coins twice',async t=>{const {repo}=await fixture(t);await finish(repo,50);const results=await Promise.allSettled([repo.purchase('sunflower','race-one'),repo.purchase('sunflower','race-two')]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);const s=await repo.snapshot(base);assert.equal(s.balance,0);assert.equal(s.plants.filter(p=>p.catalog_id==='sunflower').length,1);});
test('Five separate 60-minute days permanently earn active-day unlocks',async t=>{const {repo}=await fixture(t);for(let i=0;i<5;i++)await finish(repo,60,base+i*86400000);const s=await repo.snapshot(base+4*86400000);assert.equal(s.activeDays.length,5);assert.ok(s.unlocks.includes('kitten-two'));assert.equal(s.streak,5);await repo.setSetting('unrelated','value');assert.ok((await repo.snapshot(base+20*86400000)).unlocks.includes('kitten-two'));});
test('Legacy partial sessions shorter than a minute survive import without rewards',async()=>{const db=new TestDatabase();const repo=new FarmRepository(db);await repo.initialize({sessions:[{id:'ten-seconds',startedAt:base,endedAt:base+10000,focusedSeconds:10,status:'ended early',task:'Short try'}]});const s=await repo.snapshot(base);assert.equal(s.history[0].elapsed_seconds,10);assert.equal(s.balance,0);db.close();});
test('Plant growth is unchanged by abandoning a session and mature progress is capped',async t=>{const {repo}=await fixture(t);await finish(repo,50);await repo.purchase('sunflower','grow');await repo.selectPlant('plant:grow');await repo.start(25,'Read',base+4000000);await repo.cancel(base+4060000);assert.equal((await repo.snapshot(base)).plants.find(p=>p.id==='plant:grow').growth_minutes,0);await finish(repo,50,base+8000000);assert.equal((await repo.snapshot(base)).plants.find(p=>p.id==='plant:grow').growth_minutes,25);});

test('Land requires all ten mature varieties, XP and active days before moving in the last variety unlocks it',async t=>{
 const {db,repo}=await fixture(t);await focusDays(db,15);await db.runAsync('UPDATE user_statistics SET xp=1000,total_minutes=1000');await fullLand(db,0,Array(15).fill('apple'));await repo.initialize();assert.equal((await repo.snapshot()).areas.length,1);
 for(const [i,kind] of LAND_PLANT_TYPES.filter(id=>id!=='apple').entries()){await db.runAsync('INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,area_id) VALUES(?,?,25,25,NULL,0)',`variety-${kind}`,kind);await repo.movePlant(`variety-${kind}`,i);}
 let s=await repo.snapshot();assert.equal(s.areas.length,2);assert.equal(s.areas[1].unlock_active_days,15);assert.equal(s.areas[1].unlock_focus_xp,1000);
 await repo.setSetting('garden_area','1');await repo.growAgain('sunflower');s=await repo.snapshot();const id=s.stats.selected_plant_id;assert.equal(s.plants.find(p=>p.id===id).area_id,1);assert.equal(s.plants.find(p=>p.id===id).slot,null);await finish(repo,25,base+9000000);await repo.movePlant(id,14);s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id===id).slot,14);assert.equal(s.plants.find(p=>p.id==='field-0-14').slot,14);
});
test('Schema v1 migration preserves plants, selection, wallet and sessions', async t => {
 const {db,repo}=await fixture(t);await finish(repo,100);await repo.purchase('sunflower','old-seed');
 await db.execAsync(`ALTER TABLE owned_plants RENAME TO plants_new;
 CREATE TABLE owned_plants(id TEXT PRIMARY KEY,catalog_id TEXT NOT NULL REFERENCES plant_catalog(id),growth_minutes INTEGER NOT NULL DEFAULT 0,required_minutes INTEGER NOT NULL,slot INTEGER UNIQUE CHECK(slot IS NULL OR slot BETWEEN 0 AND 8),collected INTEGER NOT NULL DEFAULT 0,legacy_kind TEXT);
 INSERT INTO owned_plants SELECT id,catalog_id,growth_minutes,required_minutes,slot,collected,legacy_kind FROM plants_new;
 DROP TABLE plants_new; DROP TABLE pet_care_events; DROP TABLE farm_pets; DROP TABLE pet_pantry; DROP TABLE IF EXISTS area_decorations; DELETE FROM app_settings WHERE key='farm_pets_initialized_v1'; DROP TABLE garden_areas; DROP TABLE dog_care_events; DROP TABLE dog_profiles; ALTER TABLE focus_sessions DROP COLUMN growth_plant_id; ALTER TABLE focus_sessions DROP COLUMN session_tree_kind; ALTER TABLE focus_sessions DROP COLUMN session_tree_area; ALTER TABLE focus_sessions DROP COLUMN session_tree_required; PRAGMA user_version=1;`);
 const upgraded=new FarmRepository(db);await upgraded.initialize();const s=await upgraded.snapshot();
 const old=s.plants.find(p=>p.id==='plant:old-seed');assert.ok(old);assert.equal(old.area_id,0);
 assert.equal(s.stats.selected_plant_id,'plant:old-seed');assert.equal(s.balance,50);assert.equal(s.history.length,1);
 assert.equal((await db.getFirstAsync('PRAGMA user_version')).user_version,11);
});
test('Live batch preview advances during focus and freezes on pause without saving growth early',async t=>{
 const {db,repo}=await fixture(t);await finish(repo,120);await finish(repo,80,base+8000000);await db.runAsync("INSERT INTO owned_plants(id,catalog_id,required_minutes) VALUES('plant:preview-tree','apple',25)");await repo.selectPlant('plant:preview-tree');
 const start=base+16000000;await repo.start(50,'Read',start);let s=await repo.snapshot();const plant=s.plants.find(p=>p.id==='plant:preview-tree');
 assert.deepEqual(previewGrowthBatch(plant,s.session,start),{minutes:0,ready:0,pending:false});
 let visual=previewGrowthBatch(plant,s.session,start+1500000);assert.equal(visual.ready,1);assert.equal(visual.minutes,25);assert.equal(s.plants.find(p=>p.id===plant.id).growth_minutes,0);
 await repo.pause(start+1500000);s=await repo.snapshot();assert.equal(previewGrowthBatch(plant,s.session,start+99000000).ready,1);
 await repo.cancel(start+1500001);s=await repo.snapshot();assert.equal(previewGrowthBatch(plant,s.session,start+99000000).minutes,0);
 assert.ok(previewGrowth({...plant,growth_minutes:24},{...s.history[0],status:'running',deadline:start},start+1000)<25);
});
test('Mature trees stay in Garden while growth selection advances to an unfinished plant', async t => {
 const {db,repo}=await fixture(t);await finish(repo,100);await repo.purchase('sunflower','a');await db.runAsync("INSERT INTO owned_plants(id,catalog_id,required_minutes) VALUES('plant:b','sunflower',25)");
 await finish(repo,25,base+8000000);let s=await repo.snapshot();assert.equal(s.stats.selected_plant_id,'plant:b');assert.equal(s.plants.find(p=>p.id==='plant:a').growth_minutes,25);
 await assert.rejects(repo.selectPlant('plant:a'),/mature/);await finish(repo,25,base+16000000);s=await repo.snapshot();assert.equal(s.stats.selected_plant_id,null);assert.equal(s.plants.length,6);
 const balance=s.balance;await repo.growAgain('sunflower');s=await repo.snapshot();assert.ok(s.stats.selected_plant_id.startsWith('regrow:'));assert.equal(s.balance,balance);
});

test('First land starts with exactly two cats and one dog, with starter food granted once',async t=>{
 const {repo}=await fixture(t);let s=await repo.snapshot();assert.equal(s.pets.filter(p=>p.species==='cat').length,2);assert.equal(s.pets.filter(p=>p.species==='dog').length,1);assert.ok(s.pets.every(p=>p.area_id===0));assert.deepEqual(s.pantry,{cat:3,dog:3});assert.equal(s.balance,0);
 await repo.feedPet('butter',base);await repo.feedPet('pip',base);await repo.initialize();await repo.initialize();s=await repo.snapshot();assert.deepEqual(s.pantry,{cat:2,dog:2});assert.equal(s.pets.length,3);assert.equal(s.balance,0);
});
test('Pets in new lands must be bought and requests charge only once',async t=>{
 const {db,repo}=await fixture(t);await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at) VALUES(1,'Sunny meadow',?)",base);await finish(repo,120);await finish(repo,120,base+8000000);
 let s=await repo.snapshot();assert.equal(s.pets.filter(p=>p.area_id===1).length,0);
 await repo.buyPet('cat',1,'Mochi','new-cat',base);await repo.buyPet('cat',1,'Mochi','new-cat',base);s=await repo.snapshot();assert.equal(s.balance,90);assert.equal(s.pets.filter(p=>p.area_id===1).length,1);assert.equal(s.pets.find(p=>p.id==='pet:new-cat').name,'Mochi');assert.deepEqual(s.pantry,{cat:3,dog:3});
 await assert.rejects(repo.buyPet('dog',99,'Pup','locked'),/Unlock/);await assert.rejects(repo.buyPet('dog',1,'Pup','no-coins'),/need 200/);
});
test('Per-land pet caps are enforced atomically and do not block other lands',async t=>{
 const {db,repo}=await fixture(t);await db.runAsync("INSERT INTO wallet_transactions VALUES('test-coins','test-coins',2000,'test',?)",base);
 const r=await Promise.allSettled([repo.buyPet('cat',0,'Olive','c1'),repo.buyPet('cat',0,'Mochi','c2')]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);
 await repo.buyPet('dog',0,'Biscuit','d1');await assert.rejects(repo.buyPet('dog',0,'Pup','d2'),/maximum/);let s=await repo.snapshot();assert.equal(s.pets.length,5);assert.equal(s.balance,1650);
 await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at) VALUES(1,'Meadow',?)",base);await repo.buyPet('cat',1,'Mochi','c3');s=await repo.snapshot();assert.equal(s.pets.filter(p=>p.area_id===1).length,1);assert.equal(s.balance,1500);
});
test('Individual pet feeding uses shared species food, allows first-day meals and prevents repeats',async t=>{
 const {repo}=await fixture(t);await repo.feedPet('miso',base);await repo.feedPet('butter',base);await repo.feedPet('pip',base);const s=await repo.snapshot();assert.deepEqual(s.pantry,{cat:1,dog:2});assert.equal(s.balance,0);await assert.rejects(repo.feedPet('miso',base),/Already fed/);assert.equal(s.pets.find(p=>p.id==='miso').last_fed_day,localDay(base));
});
test('Food purchases, insufficient balance and direct feeding are atomic',async t=>{
 const {db,repo}=await fixture(t);await db.runAsync("UPDATE pet_pantry SET food_stock=0 WHERE species='cat'");await assert.rejects(repo.feedPet('butter',base),/20 coins/);await finish(repo,60);
 await repo.purchase('food','stock');await repo.purchase('food','stock');await repo.feedPet('miso',base);assert.equal((await repo.snapshot()).balance,40);
 const r=await Promise.allSettled([repo.feedPet('butter',base),repo.feedPet('butter',base)]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);assert.equal((await repo.snapshot()).balance,20);
});
test('Pet sickness progresses by days; recovery is paid when affordable, free otherwise',async t=>{
 const {repo}=await fixture(t);await repo.feedPet('miso',base);let s=await repo.snapshot();const cat=s.pets.find(p=>p.id==='miso');assert.equal(petCare(cat,localDay(base+86400000)).hungry,true);assert.equal(petCare(cat,localDay(base+2*86400000)).happiness,75);assert.equal(petCare(cat,localDay(base+3*86400000)).sick,true);
 await repo.treatPet('miso',base+3*86400000);assert.equal((await repo.snapshot()).balance,0);await assert.rejects(repo.treatPet('miso',base+3*86400000),/healthy/);
 await finish(repo,120);await repo.treatPet('miso',base+6*86400000);assert.equal((await repo.snapshot()).balance,20);
});
test('Vacation freezes every pet across areas and focus guards all care and purchasing',async t=>{
 const {repo}=await fixture(t);await repo.feedPet('miso',base);await repo.feedPet('butter',base);await repo.feedPet('pip',base);
 await repo.vacation(true,base+86400000);await assert.rejects(repo.feedPet('pip',base+86400000),/paused/);await repo.vacation(false,base+20*86400000);
 let s=await repo.snapshot();assert.ok(s.pets.every(p=>petCare(p,localDay(base+20*86400000)).missed===1));
 await repo.start(25,'Read',base+25*86400000);await assert.rejects(repo.feedPet('pip'),/Pause or finish/);await assert.rejects(repo.buyPet('dog',0,'Pup','busy'),/Pause or finish/);await assert.rejects(repo.renamePet('miso','Peach'),/Pause or finish/);await assert.rejects(repo.vacation(true),/Pause or finish/);
});
test('Pets, names, food, feeding records and purchases survive close/reopen',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'farm-pets-'));const file=join(dir,'farm.db');let db=new TestDatabase(file),repo=new FarmRepository(db);await repo.initialize();await repo.renamePet('miso','Peach');await repo.feedPet('miso',base);await finish(repo,120);await finish(repo,50,base+8000000);await repo.buyPet('cat',0,'Olive','permanent-cat');db.close();
 db=new TestDatabase(file);repo=new FarmRepository(db);await repo.initialize();const s=await repo.snapshot();assert.equal(s.pets.length,4);assert.equal(s.pets.find(p=>p.id==='miso').name,'Peach');assert.equal(s.pets.find(p=>p.id==='miso').last_fed_day,localDay(base));assert.equal(s.pantry.cat,2);assert.equal(s.balance,20);db.close();rmSync(dir,{recursive:true});
});
test('Version 2 pet migration preserves previous names, food, feeding dates and care events',async t=>{
 const {db,repo}=await fixture(t);await finish(repo,25);
 await db.execAsync("DROP TABLE pet_care_events; DROP TABLE farm_pets; DROP TABLE pet_pantry; DROP TABLE IF EXISTS area_decorations; DELETE FROM app_settings WHERE key='farm_pets_initialized_v1'; ALTER TABLE focus_sessions DROP COLUMN growth_plant_id; ALTER TABLE focus_sessions DROP COLUMN session_tree_kind; ALTER TABLE focus_sessions DROP COLUMN session_tree_area; ALTER TABLE focus_sessions DROP COLUMN session_tree_required; ALTER TABLE garden_areas DROP COLUMN unlock_focus_xp; ALTER TABLE garden_areas DROP COLUMN unlock_active_days; PRAGMA user_version=2;");
 await db.runAsync("INSERT INTO cat_profiles VALUES('kitten','Peach',?,?,7)",localDay(base),localDay(base));
 await db.runAsync("INSERT INTO dog_profiles VALUES('dog','Buddy',?,?,4)",localDay(base),localDay(base));
 await db.runAsync("INSERT INTO cat_care_events VALUES('old-meal','kitten','feed',?)",localDay(base));
 await repo.initialize();await repo.initialize();const s=await repo.snapshot();assert.equal(s.pets.length,3);assert.equal(s.pets.find(p=>p.id==='miso').name,'Peach');assert.equal(s.pets.find(p=>p.id==='pip').name,'Buddy');assert.deepEqual(s.pantry,{cat:7,dog:4});assert.equal(s.balance,25);assert.equal((await db.getFirstAsync('SELECT COUNT(*) n FROM pet_care_events')).n,1);
 await assert.rejects(repo.feedPet('miso',base),/Already fed/);
});
test('Pets bought during vacation do not accumulate missed feeding days',async t=>{
 const {db,repo}=await fixture(t);await db.runAsync("INSERT INTO wallet_transactions VALUES('grant','grant',150,'test',?)",base);await repo.vacation(true,base);await repo.buyPet('cat',0,'Olive','vacation-cat',base+5*86400000);await repo.vacation(false,base+10*86400000);const p=(await repo.snapshot()).pets.find(p=>p.id==='pet:vacation-cat');assert.equal(petCare(p,localDay(base+10*86400000)).missed,1);
});

test('Growth art starts sprouting with early progress and reserves fruit for maturity',()=>{
 assert.equal(growthStage(0,100),0);assert.equal(growthStage(.1,100),1);assert.equal(growthStage(25,100),2);assert.equal(growthStage(65,100),3);assert.equal(growthStage(99.999,100),3);assert.equal(growthStage(100,100),4);
});

test('An ongoing session shows a growing tree even when the old apple tree is mature',async t=>{
 const {db,repo}=await fixture(t);await finish(repo,120);await finish(repo,80,base+8000000);await db.runAsync("INSERT INTO owned_plants(id,catalog_id,required_minutes) VALUES('plant:old-apple','apple',25)");await db.runAsync('UPDATE owned_plants SET growth_minutes=required_minutes');
 const started=base+16000000;await repo.start(25,'Current focus',started,'ongoing-tree');const before=await repo.snapshot();const model=homeFocusPlant(before.plants,before.stats.selected_plant_id,before.session);
 assert.equal(model.sessionOnly,true);assert.equal(model.plant.growth_minutes,0);assert.equal(model.plant.required_minutes,25);
 const halfway=previewGrowth(model.plant,before.session,started+750000);assert.equal(halfway,12.5);assert.equal(growthStage(halfway,25),2);
 const again=await repo.snapshot();assert.equal(again.plants.find(p=>p.id==='plant:old-apple').growth_minutes,25);assert.equal(again.plants.length,9);assert.equal(again.balance,before.balance);assert.equal(again.session.id,'ongoing-tree');assert.equal(again.session.deadline,started+1500000);
 await repo.pause(started+750000);const paused=await repo.snapshot();assert.equal(previewGrowth(model.plant,paused.session,started+9999999),12.5);
 await repo.cancel(started+750001);const ended=await repo.snapshot();assert.equal(homeFocusPlant(ended.plants,ended.stats.selected_plant_id,ended.session).sessionOnly,false);assert.equal(ended.plants.find(p=>p.id==='plant:old-apple').growth_minutes,25);
});
test('Home keeps the actual unfinished plant when one exists instead of creating a session tree',()=>{
 const mature={id:'old',catalog_id:'apple',area_id:0,growth_minutes:100,required_minutes:100,slot:0,collected:0,legacy_kind:null};
 const growing={...mature,id:'new',growth_minutes:10,slot:1};
 const model=homeFocusPlant([mature,growing],'old',null);assert.equal(model.plant.id,'new');assert.equal(model.sessionOnly,false);
});

test('Farm light follows local dawn/day/dusk/night boundaries',()=>{
 const at=(h,m=0)=>new Date(2026,10,8,h,m).getTime();
 assert.equal(farmLight(at(5,59)).phase,'night');assert.equal(farmLight(at(6)).phase,'dawn');assert.equal(farmLight(at(8)).phase,'day');assert.equal(farmLight(at(17)).phase,'dusk');assert.equal(farmLight(at(19)).phase,'night');assert.equal(farmLight(at(0)).night,true);assert.notEqual(farmLight(at(12)).skyTop,farmLight(at(22)).skyTop);
});
test('Feeding poses wake before eating and stop without reusing food',()=>{
 assert.equal(feedingPose(undefined,base),null);assert.equal(feedingPose(base,base), 'wake');assert.equal(feedingPose(base,base+899),'wake');assert.equal(feedingPose(base,base+900),'eat');assert.equal(feedingPose(base,base+7499),'eat');assert.equal(feedingPose(base,base+7500),null);
 assert.equal(mealSurface([]),'ground');assert.equal(mealSurface(['toy','bed']),'ground');assert.equal(mealSurface(['bowl']),'bowl');
});
test('Cat friendships stay within the same land and pets switch between naps and play',async t=>{
 const {repo}=await fixture(t),pets=(await repo.snapshot()).pets;
 const cycle=base-base%90000;const cat=pets.find(p=>p.id==='butter');
 const nap=friendship(cat,pets,cycle+25000);assert.equal(nap.pose,'snuggle');assert.equal(nap.partner,'Miso');assert.ok(nap.action.includes('Miso'));
 assert.equal(friendship(cat,[cat,{...pets.find(p=>p.id==='miso'),area_id:1}],cycle+25000).pose,'wander');
 assert.equal(friendship(cat,pets,cycle+45000).pose,'play');assert.equal(friendship(pets.find(p=>p.id==='pip'),pets,cycle+45000).pose,'play');
 const night=new Date(2026,10,8,20,0,0).getTime();assert.equal(friendship(pets.find(p=>p.id==='pip'),pets,night+65000).pose,'sleep');
});
test('First cottage is free; new lands stay open until a cottage is bought for that land',async t=>{
 const {db,repo}=await fixture(t);await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at) VALUES(1,'Sunny meadow',?)",base);await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at) VALUES(2,'Orchard',?)",base);
 let s=await repo.snapshot();assert.equal(hasCottage(0,s.areaDecorations),true);assert.equal(hasCottage(1,s.areaDecorations),false);assert.ok(s.unlocks.includes('cottage'));
 await assert.rejects(repo.purchase('cottage','no-funds',base,1),/need 500/);await db.runAsync("INSERT INTO wallet_transactions VALUES('grant','grant',1500,'test',?)",base);
 await assert.rejects(repo.purchase('cottage','already-here',base,0),/already/);await assert.rejects(repo.purchase('cottage','land-locked',base,99),/Unlock/);
 await repo.purchase('cottage','house-1',base,1);await repo.purchase('cottage','house-1',base,1);s=await repo.snapshot();assert.equal(s.balance,1000);assert.equal(hasCottage(1,s.areaDecorations),true);assert.equal(hasCottage(2,s.areaDecorations),false);
 await assert.rejects(repo.purchase('cottage','house-duplicate',base,1),/already/);await repo.purchase('cottage','house-2',base,2);await repo.initialize();s=await repo.snapshot();assert.equal(s.balance,500);assert.equal(s.areaDecorations.length,2);assert.equal(hasCottage(2,s.areaDecorations),true);
});
test('Concurrent cottage purchases cannot buy the same land twice',async t=>{
 const {db,repo}=await fixture(t);await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at) VALUES(1,'Sunny meadow',?)",base);await db.runAsync("INSERT INTO wallet_transactions VALUES('grant','grant',1000,'test',?)",base);
 const r=await Promise.allSettled([repo.purchase('cottage','race-house-a',base,1),repo.purchase('cottage','race-house-b',base,1)]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);const s=await repo.snapshot();assert.equal(s.balance,500);assert.equal(s.areaDecorations.length,1);
 await repo.start(25,'Read',base);await assert.rejects(repo.purchase('cottage','during-focus',base,1),/Pause or finish/);
});
test('Bowl ownership changes the serving surface without changing food consumption',async t=>{
 const {repo}=await fixture(t);await finish(repo,60);let s=await repo.snapshot();assert.equal(mealSurface(s.ownedItems),'ground');await repo.feedPet('miso',base);await repo.purchase('bowl','owned-bowl',base);s=await repo.snapshot();assert.equal(mealSurface(s.ownedItems),'bowl');await repo.feedPet('butter',base);s=await repo.snapshot();assert.equal(s.pantry.cat,1);assert.equal(s.balance,20);await assert.rejects(repo.purchase('bowl','duplicate-bowl',base),/already own/);
});

test('A completed session plants its new tree once and it can be moved immediately',async t=>{
 const {repo}=await fixture(t);await finish(repo,25,base,'planted-focus');await Promise.all([repo.recover(base+1600000),repo.recover(base+1700000)]);
 let s=await repo.snapshot();assert.equal(s.plants.length,1);const tree=s.plants[0];assert.equal(tree.id,'session-tree:planted-focus');assert.equal(tree.growth_minutes,25);assert.equal(tree.required_minutes,25);assert.equal(tree.area_id,0);assert.equal(tree.slot,0);assert.equal(s.stats.selected_plant_id,null);assert.equal(s.balance,25);assert.equal(s.stats.xp,25);
 await repo.movePlant(tree.id,7);await repo.initialize();s=await repo.snapshot();assert.equal(s.plants[0].slot,7);assert.equal(s.plants.length,1);assert.equal(s.balance,25);
});
test('Long sessions create one full plant per 25 minutes and save partial growth for the next session',async t=>{
 const {repo}=await fixture(t);await finish(repo,10,base,'first-seed');let s=await repo.snapshot();assert.equal(s.plants[0].growth_minutes,10);
 await finish(repo,50,base+3600000,'keep-growing');s=await repo.snapshot();assert.equal(s.plants.length,3);assert.equal(s.plants.filter(p=>p.growth_minutes===25).length,2);assert.equal(s.plants.find(p=>p.growth_minutes<25).growth_minutes,10);assert.equal(s.history.find(h=>h.id==='keep-growing').growth_plant_id,'session-tree:first-seed');
 await finish(repo,15,base+9000000,'finish-partial');s=await repo.snapshot();assert.equal(s.plants.length,3);assert.ok(s.plants.every(p=>p.growth_minutes===25));assert.equal(s.balance,75);
});
test('Short or abandoned sessions cannot create mature trees or unlock new land',async t=>{
 const {repo}=await fixture(t);await repo.start(25,'Read',base,'abandoned-tree');await repo.cancel(base+60000);assert.equal((await repo.snapshot()).plants.length,0);
 for(let i=0;i<4;i++) await finish(repo,1,base+3600000+i*120000,`short-${i}`);const s=await repo.snapshot();assert.equal(s.plants.length,1);assert.equal(s.plants[0].growth_minutes,4);assert.equal(s.plants[0].required_minutes,25);assert.equal(s.areas.length,1);assert.equal(s.balance,4);
});
test('Extra mature trees stay collected when land requirements are not met',async t=>{
 const {db,repo}=await fixture(t);await fullLand(db,0,Array(15).fill('apple'));await finish(repo,25,base,'collected-tree');let s=await repo.snapshot();const p=s.plants.find(p=>p.id==='session-tree:collected-tree');assert.equal(p.slot,null);assert.equal(p.growth_minutes,25);assert.equal(s.areas.length,1);assert.equal(s.plants.length,16);await repo.movePlant(p.id,8);s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id==='session-tree:collected-tree').slot,8);assert.equal(s.plants.find(p=>p.id==='field-0-8').slot,null);
});
test('Missing pre-fix tree can be restored once without duplicating coins or XP',async t=>{
 const {db,repo}=await fixture(t);
 await db.runAsync("INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,area_id) VALUES('old-apple','apple',100,100,0,0)");
 await db.runAsync("INSERT INTO focus_sessions(id,status,planned_seconds,elapsed_seconds,started_at,completed_at,day) VALUES('missing-tree','completed',1500,1500,?,?,?)",base,base+1500000,localDay(base));
 await db.runAsync("INSERT INTO wallet_transactions VALUES('old-coins','focus:missing-tree',25,'Completed focus',?)",base);await db.runAsync('UPDATE user_statistics SET total_minutes=25,xp=25');
 await repo.restoreLastSessionTree('missing-tree');await assert.rejects(repo.restoreLastSessionTree('missing-tree'),/already been restored/);
 const s=await repo.snapshot();assert.equal(s.plants.length,2);const p=s.plants.find(p=>p.id==='session-tree:missing-tree');assert.equal(p.growth_minutes,25);assert.equal(p.slot,1);assert.equal(s.balance,25);assert.equal(s.stats.xp,25);assert.equal(s.history.length,1);
 await repo.movePlant(p.id,8);assert.equal((await repo.snapshot()).plants.find(p=>p.id==='session-tree:missing-tree').slot,8);
});
test('A restored tree waits in the nursery if every existing slot is still growing',async t=>{
 const {db,repo}=await fixture(t);for(let i=0;i<15;i++) await db.runAsync("INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,area_id) VALUES(?,'apple',1,100,?,0)",`seed-${i}`,i);
 await db.runAsync("INSERT INTO focus_sessions(id,status,planned_seconds,elapsed_seconds,started_at,completed_at,day) VALUES('nursery-tree','completed',1500,1500,?,?,?)",base,base+1500000,localDay(base));await repo.restoreLastSessionTree('nursery-tree');let s=await repo.snapshot();const p=s.plants.find(p=>p.id==='session-tree:nursery-tree');assert.equal(p.slot,null);assert.equal(s.areas.length,1);
 await repo.movePlant(p.id,4);s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id==='session-tree:nursery-tree').slot,4);assert.equal(s.plants.find(p=>p.id==='seed-4').slot,null);assert.equal(s.plants.length,16);
});
test('Version 4 active timer is upgraded without restarting and plants after background completion',async t=>{
 const {db,repo}=await fixture(t);const start=Date.now()-10000;await repo.start(25,'Still focusing',start,'migrated-active');const before=(await repo.snapshot()).session;
 await db.execAsync('ALTER TABLE focus_sessions DROP COLUMN growth_plant_id; ALTER TABLE focus_sessions DROP COLUMN session_tree_kind; ALTER TABLE focus_sessions DROP COLUMN session_tree_area; ALTER TABLE focus_sessions DROP COLUMN session_tree_required; ALTER TABLE garden_areas DROP COLUMN unlock_focus_xp; ALTER TABLE garden_areas DROP COLUMN unlock_active_days; PRAGMA user_version=4;');
 await repo.initialize();let s=await repo.snapshot();assert.equal(s.session.id,before.id);assert.equal(s.session.deadline,before.deadline);assert.equal(s.session.session_tree_kind,'apple');assert.equal(s.plants.length,0);
 await repo.recover(before.deadline+1);await repo.initialize();s=await repo.snapshot();assert.equal(s.plants.length,1);assert.equal(s.plants[0].id,'session-tree:migrated-active');assert.equal(s.balance,25);
});

test('A 50-minute session grows exactly two plants and duplicate recovery grants nothing twice',async t=>{
 const {repo}=await fixture(t);await finish(repo,50,base,'fifty');await Promise.all([repo.recover(base+5000000),repo.recover(base+5000000)]);const s=await repo.snapshot();assert.equal(s.plants.length,2);assert.ok(s.plants.every(p=>p.growth_minutes===25 && p.required_minutes===25));assert.equal(s.balance,50);assert.equal(s.stats.xp,50);
});
test('A 30-minute session plants one full tree and five minutes of the next without losing time',async t=>{
 const {repo}=await fixture(t);await finish(repo,30,base,'thirty');let s=await repo.snapshot();assert.equal(s.plants.length,2);assert.equal(s.plants.filter(p=>p.growth_minutes===25).length,1);assert.equal(s.plants.find(p=>p.growth_minutes<25).growth_minutes,5);assert.equal(s.stats.selected_plant_id,s.plants.find(p=>p.growth_minutes===5).id);
 await finish(repo,20,base+4000000,'twenty');s=await repo.snapshot();assert.equal(s.plants.length,2);assert.ok(s.plants.every(p=>p.growth_minutes===25));assert.equal(s.stats.total_minutes,50);
});
test('375 completed minutes fill the plots but do not bypass days, XP or variety requirements',async t=>{
 const {repo}=await fixture(t);for(let i=0;i<7;i++) await finish(repo,50,base+i*86400000,`long-${i}`);await finish(repo,25,base+7*86400000,'last-plot');let s=await repo.snapshot();assert.equal(s.stats.total_minutes,375);assert.equal(s.plants.filter(p=>p.slot!==null).length,15);assert.equal(s.areas.length,1);await finish(repo,50,base+8*86400000,'extra-focus');s=await repo.snapshot();assert.equal(s.plants.filter(p=>p.slot===null).length,2);assert.ok(s.plants.every(p=>p.growth_minutes===25));assert.equal(s.areas.length,1);
});
test('Every catalog plant has the same 25-minute growth requirement while unlocks remain gated',async t=>{
 const {db,repo}=await fixture(t);const rows=await db.getAllAsync('SELECT * FROM plant_catalog');assert.equal(rows.length,10);assert.ok(rows.every(p=>p.growth_requirement===25));await assert.rejects(repo.purchase('mango','too-early'),/unlock/);
});
test('Version 5 migration preserves prior growth minutes by converting overflow into additional plants',async t=>{
 const {db,repo}=await fixture(t);await db.runAsync("INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,area_id) VALUES('old-long-apple','apple',100,100,0,0)");await db.execAsync('ALTER TABLE garden_areas DROP COLUMN unlock_focus_xp; ALTER TABLE garden_areas DROP COLUMN unlock_active_days; PRAGMA user_version=5');
 await repo.initialize();await repo.initialize();const s=await repo.snapshot();assert.equal(s.plants.length,4);assert.ok(s.plants.every(p=>p.growth_minutes===25 && p.required_minutes===25));assert.equal(s.plants.reduce((n,p)=>n+p.growth_minutes,0),100);assert.equal(s.balance,0);assert.equal(s.stats.xp,0);assert.equal(s.settings.growth_v6_pending,undefined);
});
test('Active timers keep their deadlines when migrating to 25-minute plants',async t=>{
 const {db,repo}=await fixture(t),start=Date.now()-10000;await repo.start(50,'Read',start,'old-fifty');await db.runAsync('UPDATE focus_sessions SET session_tree_required=100 WHERE id=?','old-fifty');await db.execAsync('ALTER TABLE garden_areas DROP COLUMN unlock_focus_xp; ALTER TABLE garden_areas DROP COLUMN unlock_active_days; PRAGMA user_version=5');const deadline=(await repo.snapshot()).session.deadline;
 await repo.initialize();let s=await repo.snapshot();assert.equal(s.session.deadline,deadline);assert.equal(s.session.planned_seconds,3000);assert.equal(s.session.session_tree_required,25);await repo.recover(deadline+1);s=await repo.snapshot();assert.equal(s.plants.length,2);assert.ok(s.plants.every(p=>p.growth_minutes===25));assert.equal(s.balance,50);
});

test('Partial plants stay off plots and are placed automatically only at full growth',async t=>{
 const {repo}=await fixture(t);await finish(repo,30,base,'first-thirty');let s=await repo.snapshot();const partial=s.plants.find(p=>p.growth_minutes===5);assert.equal(partial.slot,null);assert.equal(s.plants.filter(p=>p.slot!==null).length,1);await assert.rejects(repo.movePlant(partial.id,2),/still growing/);await repo.initialize();assert.equal((await repo.snapshot()).plants.find(p=>p.id===partial.id).growth_minutes,5);
 await finish(repo,20,base+4000000,'last-twenty');s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id===partial.id).growth_minutes,25);assert.notEqual(s.plants.find(p=>p.id===partial.id).slot,null);assert.equal(s.plants.filter(p=>p.slot!==null).length,2);
});
test('Older partial plots are hidden by migration without losing their saved growth',async t=>{
 const {db,repo}=await fixture(t);await db.runAsync("INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,area_id) VALUES('mature','apple',25,25,0,0)");await db.runAsync("INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes,slot,area_id) VALUES('half','apple',10,25,1,0)");await db.execAsync('ALTER TABLE garden_areas DROP COLUMN unlock_focus_xp; ALTER TABLE garden_areas DROP COLUMN unlock_active_days; PRAGMA user_version=6;');await repo.initialize();let s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id==='half').slot,null);assert.equal(s.plants.find(p=>p.id==='half').growth_minutes,10);assert.equal(s.plants.find(p=>p.id==='mature').slot,0);await finish(repo,15,base,'finish-half');s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id==='half').slot,1);
});
test('Each land requires exactly 15 additional active days and 1000 additional XP after the last unlock',async t=>{
 const {db,repo}=await fixture(t);await fullLand(db);await focusDays(db,15);await db.runAsync('UPDATE user_statistics SET xp=1000,total_minutes=1000');await repo.initialize();let s=await repo.snapshot();assert.equal(s.areas.length,2);assert.equal(s.areas[1].unlock_active_days,15);await fullLand(db,1);await focusDays(db,29);await db.runAsync('UPDATE user_statistics SET xp=2000,total_minutes=2000');await repo.initialize();assert.equal((await repo.snapshot()).areas.length,2);await focusDays(db,30);await repo.initialize();s=await repo.snapshot();assert.equal(s.areas.length,3);assert.equal(s.areas[2].unlock_active_days,30);await fullLand(db,2);await focusDays(db,44);await db.runAsync('UPDATE user_statistics SET xp=3000,total_minutes=3000');await repo.initialize();assert.equal((await repo.snapshot()).areas.length,3);await focusDays(db,45);await repo.initialize();assert.equal((await repo.snapshot()).areas.length,4);assert.equal(LAND_UNLOCK.activeDays,15);
});
test('High points and full variety cannot bypass the 15-day requirement',async t=>{
 const {db,repo}=await fixture(t);await fullLand(db);await focusDays(db,14);await db.runAsync('UPDATE user_statistics SET xp=10000,total_minutes=10000');await repo.initialize();assert.equal((await repo.snapshot()).areas.length,1);await focusDays(db,15);await repo.initialize();assert.equal((await repo.snapshot()).areas.length,2);
});
test('Late unlocks start a fresh 15-day and 1000-XP interval instead of banking old days',async t=>{
 const {db,repo}=await fixture(t);await focusDays(db,20);await fullLand(db);await db.runAsync('UPDATE user_statistics SET xp=2500,total_minutes=2500');await repo.initialize();let s=await repo.snapshot();const area=s.areas[1];assert.equal(area.unlock_active_days,20);assert.equal(area.unlock_focus_xp,2500);await fullLand(db,1);await focusDays(db,34);await db.runAsync('UPDATE user_statistics SET xp=3500,total_minutes=3500');await repo.initialize();s=await repo.snapshot();assert.equal(s.areas.length,2);const progress=landProgress(s.areas[1],s.plants,s.stats.xp,s.activeDays.length);assert.equal(progress.daysProgress,14);assert.equal(progress.daysRequired,35);await focusDays(db,35);await repo.initialize();assert.equal((await repo.snapshot()).areas.length,3);
});
test('Missing XP or a variety prevents expansion; seeds and collected plants do not count as planted varieties',async t=>{
 const {db,repo}=await fixture(t);await fullLand(db);await focusDays(db,15);await db.runAsync('UPDATE user_statistics SET xp=999,total_minutes=999');await repo.initialize();assert.equal((await repo.snapshot()).areas.length,1);await db.runAsync('UPDATE user_statistics SET xp=1000,total_minutes=1000');await db.runAsync("UPDATE owned_plants SET slot=NULL WHERE catalog_id='mango'");await repo.initialize();let s=await repo.snapshot();assert.equal(s.areas.length,2); // Mature collection tree is automatically planted into the free spot.
 const progress=landProgress(s.areas[1],s.plants,1000,15);assert.equal(progress.ready,false);assert.equal(progress.grown,0);
 const first=s.areas[0],withoutCherry=s.plants.filter(p=>p.catalog_id!=='mango');assert.ok(landProgress(first,withoutCherry,1000,15).missing.includes('mango'));
});

test('Previously unlocked land is preserved and the next interval starts fresh after the rules update',async t=>{
 const {db,repo}=await fixture(t);await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at) VALUES(1,'Existing meadow',?)",base+3*86400000);await focusDays(db,3);await db.runAsync('UPDATE user_statistics SET xp=500,total_minutes=500');await db.execAsync('ALTER TABLE garden_areas DROP COLUMN unlock_focus_xp; ALTER TABLE garden_areas DROP COLUMN unlock_active_days; PRAGMA user_version=7;');await repo.initialize();const s=await repo.snapshot();assert.equal(s.areas.length,2);assert.equal(s.areas[1].unlock_focus_xp,500);assert.equal(s.areas[1].unlock_active_days,3);const next=landProgress(s.areas[1],s.plants,s.stats.xp,s.activeDays.length);assert.equal(next.xpRequired,1500);assert.equal(next.daysRequired,18);assert.equal(next.daysProgress,0);
});
test('Waiting calendar days without active focus cannot unlock a new land',async t=>{
 const {db,repo}=await fixture(t);await fullLand(db);await db.runAsync('UPDATE user_statistics SET xp=1000,total_minutes=1000');await repo.initialize();const s=await repo.snapshot(base+30*86400000);assert.equal(s.activeDays.length,0);assert.equal(s.areas.length,1);assert.equal(landProgress(s.areas[0],s.plants,s.stats.xp,s.activeDays.length).ready,false);
});

test('An active day needs 60 completed focus minutes and combines sessions on the same date',async t=>{
 const {repo}=await fixture(t);await finish(repo,25,base,'hour-a');await finish(repo,25,base+1800000,'hour-b');assert.equal((await repo.snapshot(base)).activeDays.length,0);await finish(repo,9,base+3600000,'hour-c');assert.equal((await repo.snapshot(base)).activeDays.length,0);await finish(repo,1,base+4300000,'hour-d');let s=await repo.snapshot(base);assert.equal(s.activeDays.length,1);assert.equal(s.todayMinutes,60);await finish(repo,25,base+4500000,'more-same-day');s=await repo.snapshot(base);assert.equal(s.activeDays.length,1);
});
test('Short days and abandoned time cannot satisfy the hour-long active-day rule',async t=>{
 const {repo}=await fixture(t);await finish(repo,30,base,'half-a');await finish(repo,30,base+86400000,'half-b');assert.equal((await repo.snapshot()).activeDays.length,0);await repo.start(60,'Read',base+2*86400000,'cancel-hour');await repo.cancel(base+2*86400000+59*60000);assert.equal((await repo.snapshot()).activeDays.length,0);
});
test('Raising the day threshold preserves hour-qualified progress after a previously unlocked land',async t=>{
 const {db,repo}=await fixture(t),unlocked=base+15*86400000;
 await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at,unlock_focus_xp,unlock_active_days) VALUES(1,'Old meadow',?,1000,15)",unlocked);
 for(let i=0;i<20;i++){const minutes=i<3 || i>=15 ? 60 : 20;await db.runAsync("INSERT INTO focus_sessions(id,status,planned_seconds,elapsed_seconds,started_at,completed_at,day) VALUES(?,'completed',?,?,?,?,?)",`old-rule-${i}`,minutes*60,minutes*60,base+i*86400000,base+i*86400000+minutes*60000,localDay(base+i*86400000));}
 await db.runAsync('UPDATE user_statistics SET xp=1300,total_minutes=1300');await db.execAsync('PRAGMA user_version=8');await repo.initialize();let s=await repo.snapshot();assert.equal(s.areas.length,2);assert.equal(s.areas[1].unlock_active_days,3);assert.equal(s.areas[1].unlock_focus_xp,1000);assert.equal(s.activeDays.length,8);const next=landProgress(s.areas[1],s.plants,s.stats.xp,s.activeDays.length);assert.equal(next.daysProgress,5);assert.equal(next.daysRequired,18);assert.equal(next.xpProgress,300);await repo.initialize();s=await repo.snapshot();assert.equal(s.areas[1].unlock_active_days,3);
});


test('Expanded catalog plants unlock through focus, regrow freely, and cannot be repurchased', async t => {
 const {db,repo}=await fixture(t); await assert.rejects(repo.purchase('mango','locked-mango'),/unlock/);
 await finish(repo,120);await repo.purchase('carrot','carrots');await repo.selectPlant('plant:carrots');await finish(repo,25,base+8000000);let s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id==='plant:carrots').growth_minutes,25);
 const balance=s.balance;await repo.growAgain('carrot');s=await repo.snapshot();const seed=s.stats.selected_plant_id;await repo.growAgain('carrot');assert.equal((await repo.snapshot()).stats.selected_plant_id,seed);assert.equal((await repo.snapshot()).balance,balance);
 await assert.rejects(repo.purchase('carrot','duplicate'),/already own/);await finish(repo,25,base+16000000);assert.equal((await repo.snapshot()).plants.find(p=>p.id===seed).growth_minutes,25);await repo.initialize();assert.equal((await db.getFirstAsync('SELECT COUNT(*) n FROM plant_catalog')).n,10);
});
test('Focus duration rejects invalid numeric values before creating a timer', async t => {
 const {repo}=await fixture(t);for(const n of [NaN,Infinity,-5,0,121,25.5,'25'])await assert.rejects(repo.start(n,'Test',base),/whole minutes/);assert.equal((await repo.snapshot()).session,null);
 for(const n of [25,30,45,50,60,75,90,105,120]){await repo.start(n,'Test',base);assert.equal((await repo.snapshot()).session.planned_seconds,n*60);await repo.cancel(base+1000);}
});
test('Fifteen plot migration preserves trees, cottages, wallet, and unlocked land', async t => {
 const {db,repo}=await fixture(t);await finish(repo,50);await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at) VALUES(1,'Meadow',?)",base);await db.runAsync("INSERT INTO area_decorations VALUES(1,'cottage')");await db.execAsync('PRAGMA user_version=9');await repo.initialize();const id=(await repo.snapshot()).plants[0].id;await repo.movePlant(id,14);const s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id===id).slot,14);assert.equal(s.balance,50);assert.equal(s.areas.length,2);assert.ok(s.areaDecorations.some(d=>d.area_id===1&&d.item_id==='cottage'));await assert.rejects(repo.movePlant(s.plants[0].id,15),/garden spot/);await assert.rejects(db.runAsync('UPDATE owned_plants SET slot=15'),/CHECK/);
});
test('Cat and dog houses are real coin purchases scoped to each unlocked land', async t => {
 const {db,repo}=await fixture(t);await assert.rejects(repo.purchase('luxury-house','locked-cat-house',base,0),/unlock/);await db.runAsync('UPDATE user_statistics SET xp=1800,total_minutes=1800');await db.runAsync("INSERT INTO wallet_transactions VALUES('house-funds','house-funds',4000,'fixture',?)",base);await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at) VALUES(1,'Meadow',?)",base);
 await repo.purchase('luxury-house','cat-house',base,0);await repo.purchase('dog-house','dog-house',base,1);await repo.purchase('dog-house','dog-house',base,1);await assert.rejects(repo.purchase('dog-house','duplicate-house',base,1),/already/);await assert.rejects(repo.purchase('dog-house','locked-land',base,99),/Unlock/);await repo.initialize();const s=await repo.snapshot();assert.equal(s.balance,1600);assert.equal(s.areaDecorations.length,2);assert.ok(s.areaDecorations.some(d=>d.area_id===0&&d.item_id==='luxury-house'));assert.ok(s.areaDecorations.some(d=>d.area_id===1&&d.item_id==='dog-house'));assert.equal(s.ownedItems.includes('bowl'),false);
});


test('The ten shop varieties match the land checklist and five repeated favorites finish the plots', async t => {
 const {CATALOG}=await import('../src/domain/catalog.ts');const ids=CATALOG.filter(i=>i.kind==='plant').map(i=>i.id);assert.equal(ids.length,10);assert.deepEqual([...ids].sort(),[...LAND_PLANT_TYPES].sort());
 const {db,repo}=await fixture(t);await fullLand(db);let s=await repo.snapshot();assert.equal(landProgress(s.areas[0],s.plants,1000,15).ready,true);
 await db.runAsync("UPDATE owned_plants SET catalog_id='apple' WHERE catalog_id='tomato'");s=await repo.snapshot();const missing=landProgress(s.areas[0],s.plants,1000,15);assert.deepEqual(missing.missing,['tomato']);assert.equal(missing.grown,15);assert.equal(missing.ready,false);
});
test('Reducing the catalog preserves retired plants and active growth without offering retired seeds', async t => {
 // Initialization recovers timers using the wall clock; keep it at the fixture start.
 t.mock.method(Date, 'now', () => base);
 const {RETIRED_PLANTS,itemById}=await import('../src/domain/catalog.ts');const {db,repo}=await fixture(t);const old=RETIRED_PLANTS.find(p=>p.id==='cherry');await db.runAsync('INSERT INTO plant_catalog VALUES(?,?,?,?,?,?)',old.id,old.name,25,old.price,old.minutes,old.days);
 await db.runAsync("INSERT INTO owned_plants(id,catalog_id,growth_minutes,required_minutes) VALUES('saved-blossom','cherry',10,25)");await repo.selectPlant('saved-blossom');await repo.start(15,'Finish saved tree',base,'saved-session');const before=await repo.snapshot(base);await repo.initialize();let s=await repo.snapshot(base);assert.equal(s.session.deadline,before.session.deadline);assert.equal(s.plants.find(p=>p.id==='saved-blossom').growth_minutes,10);assert.equal(itemById('cherry').name,'Cherry blossom');
 await repo.recover(base+900000);s=await repo.snapshot(base);assert.equal(s.plants.find(p=>p.id==='saved-blossom').growth_minutes,25);assert.notEqual(s.plants.find(p=>p.id==='saved-blossom').slot,null);await assert.rejects(repo.purchase('cherry','removed-seed'),/preview/);await assert.rejects(repo.growAgain('cherry'),/purchase/);await repo.start(25,'New garden',base+2000000);assert.equal((await repo.snapshot(base)).session.session_tree_kind,'apple');
});

test('Moving a mature plant to the Great Forest frees its plot permanently without rewards', async t => {
 const {db,repo}=await fixture(t);await finish(repo,25,base,'forest-start');let s=await repo.snapshot(base);const plant=s.plants[0],balance=s.balance,xp=s.stats.xp;
 await repo.sendToForest(plant.id,base+1600000);await repo.sendToForest(plant.id,base+1700000);s=await repo.snapshot(base);assert.equal(s.plants.length,0);assert.equal(s.forest.length,1);assert.equal(s.forest[0].forest_at,base+1600000);assert.equal(s.forest[0].slot,null);assert.equal(s.balance,balance);assert.equal(s.stats.xp,xp);
 await assert.rejects(repo.movePlant(plant.id,0),/permanently/);await assert.rejects(db.runAsync('UPDATE owned_plants SET slot=0 WHERE id=?',plant.id),/cannot return/);await assert.rejects(db.runAsync('UPDATE owned_plants SET forest_at=NULL WHERE id=?',plant.id),/cannot return/);
 await repo.initialize();s=await repo.snapshot();assert.equal(s.forest.length,1);assert.equal(s.plants.length,0);await finish(repo,25,base+3000000,'new-after-forest');s=await repo.snapshot();assert.equal(s.plants.length,1);assert.equal(s.plants[0].slot,0);assert.notEqual(s.plants[0].id,plant.id);assert.equal(s.forest.length,1);
});
test('Forest varieties stay owned but growing them again requires new completed focus', async t => {
 const {repo}=await fixture(t);await finish(repo,100);await repo.purchase('sunflower','forest-flower');await repo.selectPlant('plant:forest-flower');await finish(repo,25,base+8000000);await repo.sendToForest('plant:forest-flower');let s=await repo.snapshot();const before=s.balance;await assert.rejects(repo.purchase('sunflower','buy-again'),/already own/);await repo.growAgain('sunflower');s=await repo.snapshot();const seed=s.plants.find(p=>p.id===s.stats.selected_plant_id);assert.equal(seed.growth_minutes,0);assert.equal(seed.slot,null);assert.equal(s.balance,before);await finish(repo,25,base+16000000);s=await repo.snapshot();assert.equal(s.plants.find(p=>p.id===seed.id).growth_minutes,25);assert.equal(s.forest.length,1);
});
test('Great Forest rejects seedlings, missing plants, and transfers during focus', async t => {
 const {repo}=await fixture(t);await assert.rejects(repo.sendToForest('missing'),/not found/);await finish(repo,30);let s=await repo.snapshot();const seed=s.plants.find(p=>p.growth_minutes<25),adult=s.plants.find(p=>p.growth_minutes===25);await assert.rejects(repo.sendToForest(seed.id),/Finish growing/);await repo.start(25,'Read',base+3000000);await assert.rejects(repo.sendToForest(adult.id),/Pause or finish/);s=await repo.snapshot();assert.equal(s.forest.length,0);assert.equal(s.plants.length,2);
});
test('Forest plants cannot satisfy a land checklist or be transplanted to a new land', async t => {
 const {db,repo}=await fixture(t);await fullLand(db);let s=await repo.snapshot();const mango=s.plants.find(p=>p.catalog_id==='mango');await repo.sendToForest(mango.id);s=await repo.snapshot();let progress=landProgress(s.areas[0],[...s.plants,...s.forest],1000,15);assert.equal(progress.grown,14);assert.ok(progress.missing.includes('mango'));assert.equal(progress.ready,false);
 await db.runAsync("INSERT INTO garden_areas(id,name,unlocked_at) VALUES(1,'New meadow',?)",base);await assert.rejects(db.runAsync('UPDATE owned_plants SET area_id=1 WHERE id=?',mango.id),/cannot return/);await repo.setSetting('garden_area','1');await repo.initialize();s=await repo.snapshot();assert.equal(s.plants.filter(p=>p.area_id===1).length,0);assert.equal(s.forest[0].area_id,0);
});
test('Version 10 migration preserves existing plants and an active timer before adding the forest', async t => {
 const {db,repo}=await fixture(t);await finish(repo,25);await repo.start(50,'Read',Date.now()-1000,'forest-migrate');const before=await repo.snapshot();await db.execAsync('DROP TRIGGER forest_is_permanent; DROP INDEX forest_plants; ALTER TABLE owned_plants DROP COLUMN forest_at; PRAGMA user_version=10;');await repo.initialize();let s=await repo.snapshot();assert.equal(s.session.deadline,before.session.deadline);assert.equal(s.balance,before.balance);assert.equal(s.plants[0].id,before.plants[0].id);assert.equal(s.forest.length,0);await repo.cancel();await repo.sendToForest(s.plants[0].id);await repo.initialize();s=await repo.snapshot();assert.equal(s.forest.length,1);assert.equal((await db.getFirstAsync('PRAGMA user_version')).user_version,11);
});

test('App-blocking configuration validates consent, package identifiers, and persistent custom choices', async t => {
 const {blockingConfig,validateBlockingConfig}=await import('../src/domain/blocking.ts');const {db,repo}=await fixture(t);
 assert.deepEqual(blockingConfig({}),{enabled:false,consented:false,packages:[]});assert.equal(blockingConfig({app_blocking:'broken'}).enabled,false);
 for(const config of [{enabled:true,consented:false,packages:['com.example.video']},{enabled:true,consented:true,packages:[]},{enabled:true,consented:true,packages:['bad package']},{enabled:true,consented:true,packages:[null]},{enabled:'yes',consented:true,packages:[]},{enabled:false,consented:false,packages:Array(251).fill('com.example.video')}])assert.throws(()=>validateBlockingConfig(config));
 await repo.configureBlocking({enabled:true,consented:true,packages:['com.example.video','com.example.games','com.example.video']});const again=new FarmRepository(db);await again.initialize();let s=await again.snapshot();assert.deepEqual(blockingConfig(s.settings),{enabled:true,consented:true,packages:['com.example.video','com.example.games']});
 await repo.start(25,'Study',base);await assert.rejects(repo.configureBlocking({enabled:false,consented:true,packages:[]}),/Pause or finish/);await repo.pause(base+1000);await repo.configureBlocking({enabled:false,consented:true,packages:['com.example.video']});s=await repo.snapshot();assert.equal(blockingConfig(s.settings).enabled,false);
});
test('Native blocking state applies only during running unexpired sessions, never pauses or cancelled sessions', async t => {
 const {blockingFocusState}=await import('../src/domain/blocking.ts');const {repo}=await fixture(t);await repo.configureBlocking({enabled:true,consented:true,packages:['com.example.video']});await repo.start(25,'Read',base,'guard-session');let s=await repo.snapshot(base);assert.equal(blockingFocusState(s,base).sessionId,'guard-session');assert.equal(blockingFocusState(s,base).deadline,base+1500000);assert.equal(blockingFocusState(s,base+1500000).sessionId,null);
 await repo.pause(base+60000);s=await repo.snapshot(base);assert.equal(blockingFocusState(s,base).deadline,0);await repo.resume(base+120000);s=await repo.snapshot(base);assert.equal(blockingFocusState(s,base+120000).sessionId,'guard-session');await repo.cancel(base+180000);assert.equal(blockingFocusState(await repo.snapshot(),base).sessionId,null);
});
test('Emergency exit is cancelled before cold-start recovery even when the deadline has passed', async t => {
 const {db,repo}=await fixture(t);const started=Date.now()-120000;await repo.start(1,'Read',started,'native-exit');await repo.initialize(undefined,{sessionId:'native-exit',endedAt:started+30000});let s=await repo.snapshot();assert.equal(s.session,null);assert.equal(s.history[0].status,'cancelled');assert.equal(s.history[0].elapsed_seconds,30);assert.equal(s.balance,0);assert.equal(s.stats.xp,0);assert.equal(s.plants.length,0);
 const again=new FarmRepository(db);await again.initialize(undefined,{sessionId:'native-exit',endedAt:started+30000});s=await again.snapshot();assert.equal(s.balance,0);assert.equal(s.history.length,1);
});
test('A stale blocker exit never cancels a different session or removes legitimate completion rewards', async t => {
 const {repo}=await fixture(t);await finish(repo,25,base,'already-done');await repo.start(25,'New work',base+2000000,'new-work');await repo.applyBlockerExit({sessionId:'already-done',endedAt:base+10000});let s=await repo.snapshot(base);assert.equal(s.session.id,'new-work');assert.equal(s.balance,25);await repo.applyBlockerExit({sessionId:'new-work',endedAt:base+2030000});await repo.recover(base+9000000);s=await repo.snapshot();assert.equal(s.session,null);assert.equal(s.balance,25);assert.equal(s.stats.xp,25);assert.equal(s.history.find(h=>h.id==='new-work').status,'cancelled');
});
test('Blocking settings and the native emergency record survive an actual database close and reopen', async()=>{
 const dir=mkdtempSync(join(tmpdir(),'focus-blocker-')),path=join(dir,'farm.db');let db=new TestDatabase(path),repo=new FarmRepository(db);const start=Date.now()-120000;
 try{await repo.initialize();await repo.configureBlocking({enabled:true,consented:true,packages:['com.example.video']});await repo.start(1,'Study',start,'restart-blocker');db.close();db=new TestDatabase(path);repo=new FarmRepository(db);await repo.initialize(undefined,{sessionId:'restart-blocker',endedAt:start+15000});const s=await repo.snapshot();assert.equal(s.history[0].status,'cancelled');assert.equal(s.balance,0);assert.equal(JSON.parse(s.settings.app_blocking).packages[0],'com.example.video');}finally{db.close();rmSync(dir,{recursive:true});}
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {FocusJournal} from '../src/journal.mjs';
const entry={id:'one',startedAt:1000,endedAt:61000,focusedSeconds:60,task:'Read',status:'completed'};
test('history survives serialization and deduplicates completion events',()=>{const j=new FocusJournal();j.add(entry);j.add(entry);const restored=new FocusJournal(JSON.parse(JSON.stringify(j.snapshot())));assert.deepEqual(restored.snapshot(),[entry]);});
test('corrupt and unsupported saved records are filtered',()=>{const j=new FocusJournal([null,{},entry,{...entry,id:'bad',status:'fake'},{...entry,id:'backward',endedAt:0}]);assert.deepEqual(j.snapshot(),[entry]);assert.equal(new FocusJournal(null).entries.length,0);});
test('history orders latest moments first and retains early sessions',()=>{const j=new FocusJournal([entry]);j.add({...entry,id:'two',startedAt:70000,endedAt:80000,focusedSeconds:10,status:'ended early'});assert.equal(j.entries[0].id,'two');assert.equal(j.entries[0].focusedSeconds,10);});

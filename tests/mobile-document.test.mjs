import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {createMobileDocument,mobileStorageKey} from '../src/mobile-document.mjs';
const base='<!doctype html><html><head></head><body>garden</body></html>';
function bridge(saved){const messages=[];const window={ReactNativeWebView:{postMessage:s=>messages.push(JSON.parse(s))}};const html=createMobileDocument(base,saved);const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];runInNewContext(code,{window});return {window,messages,html};}
test('Expo document restores stored nickname/history before garden code',()=>{const stored=JSON.stringify({nickname:'ammuluu',sessions:[{task:'Math'}]});const {window}=bridge(stored);assert.equal(window.localStorage.getItem(mobileStorageKey),stored);});
test('garden storage updates are sent to native persistent storage',()=>{const {window,messages}=bridge(null);window.localStorage.setItem(mobileStorageKey,'{"nickname":"Peach"}');assert.equal(messages.length,1);assert.equal(messages[0].key,mobileStorageKey);assert.equal(window.localStorage.getItem(mobileStorageKey),messages[0].value);});
test('saved text cannot close the initialization script',()=>{const saved='</script><script>alert(1)</script>';const {window,html}=bridge(saved);assert.equal(window.localStorage.getItem(mobileStorageKey),saved);assert.equal((html.match(/<script>/g)||[]).length,1);});
test('unrelated web storage keys cannot overwrite native session history',()=>{const {window,messages}=bridge('saved');window.localStorage.setItem('other','ignored');assert.equal(messages.length,0);assert.equal(window.localStorage.getItem(mobileStorageKey),'saved');window.localStorage.removeItem(mobileStorageKey);assert.equal(messages[0].value,null);});

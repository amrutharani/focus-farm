import {cpSync,mkdirSync} from 'node:fs';
import './build.mjs';
const root=new URL('../',import.meta.url);
mkdirSync(new URL('android/app/src/main/assets/site/',root),{recursive:true});
cpSync(new URL('dist/',root),new URL('android/app/src/main/assets/site/',root),{recursive:true});
console.log('Android assets updated. Open android/ in Android Studio to build the APK.');

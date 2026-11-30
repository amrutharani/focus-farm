const $ = id => document.getElementById(id);
const storageKey = 'little-pause-garden-v1';
let saved = {};
try {saved = JSON.parse(localStorage.getItem(storageKey)) || {};} catch {}
if (!saved || typeof saved !== 'object') saved = {};
const timer = new GardenTimer(saved.timer);
const journal = new FocusJournal(saved.sessions);
const farm = new FocusFarm(saved.farm);
let nickname = typeof saved.nickname === 'string' ? saved.nickname.trim().slice(0,24) : '';
// Correct the owner's previously entered spelling, while preserving other users' names.
if (nickname.toLowerCase() === 'ammulu') nickname = 'ammuluu';
const sessionQuotes = [
  'One small step is enough to begin.',
  'You don’t need a perfect day to make a little progress.',
  'Give this one thing your attention. Everything else can wait.',
  'A quiet page. A small start. You’ve got this.',
  'Let today’s effort be a gift to your future self.',
  'You can go slowly and still get somewhere.',
  'Start with the next sentence, not the whole chapter.',
  'Keep showing up for the things that matter to you.',
  'A little less rushing. A little more doing.',
  'You’ve done difficult things before. Take this one step at a time.',
  'This moment doesn’t have to be perfect to count.',
  'Make a little room for something you’re proud of.',
  'Small efforts have a way of becoming something lovely.',
  'Stay with it for a little while. See what happens.',
  'Your pace is yours. Keep taking the next step.',
  'Today, a little focus is enough.'
];
let quoteIndex = Number.isSafeInteger(saved.quoteIndex) && saved.quoteIndex >= 0 ? saved.quoteIndex % sessionQuotes.length : 0;
let quoteSessionId = typeof saved.quoteSessionId === 'string' ? saved.quoteSessionId : '';
let farmDockCollapsed = saved.farmDockCollapsed === true;
let historyLimit = 8;
let storageWarning = false;
const native = window.LittlePauseAndroid || null;
function syncNative() {if (native) {try {native.setFocusSession(timer.sessionId || '', timer.mode === 'focus' && timer.running ? timer.deadline : 0);} catch {}}}
let sound = saved.sound === true;
let still = saved.still === true || (saved.still == null && matchMedia('(prefers-reduced-motion: reduce)').matches);
let audio;
let toastTimeout;
function persist() {
  syncNative();
  try {localStorage.setItem(storageKey, JSON.stringify({timer:timer.snapshot(), task:$('task').value, sound, still, nickname, quoteIndex, quoteSessionId, farmDockCollapsed, farm:farm.snapshot(), sessions:journal.snapshot()}));}
  catch {if (!storageWarning) {storageWarning = true; $('history-privacy').textContent = 'Browser storage is unavailable or full. New sessions cannot be saved after closing this page.'; announce('Your browser couldn’t save this session. Please keep this page open.');}}
}
function announce(message) {$('announcement').textContent = message; $('announcement').classList.add('show'); clearTimeout(toastTimeout); toastTimeout = setTimeout(() => $('announcement').classList.remove('show'), 6500);}
function unlockAudio() {if (!sound) return; try {audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') void audio.resume().catch(()=>{});} catch {}}
function ring() {if (!sound) return; unlockAudio(); if (!audio) return; for (const [i, frequency] of [659.25, 783.99, 987.77].entries()) {const osc = audio.createOscillator(); const gain = audio.createGain(); osc.type = 'sine'; osc.frequency.value = frequency; const at = audio.currentTime + i * .22; gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(.12, at + .015); gain.gain.exponentialRampToValueAtTime(.001, at + 1.3); osc.connect(gain); gain.connect(audio.destination); osc.start(at); osc.stop(at + 1.4);}}
let currentScreen = 'focus';
function fillSettings() {$('nickname-setting').value=nickname || 'friend';for(const [mode,duration] of Object.entries(timer.durations))$('settings-form').elements[mode].value=duration;}
function showScreen(screen, updateAddress=true) {
  currentScreen=['focus','cattle','history','settings'].includes(screen)?screen:'focus';
  const visiting=currentScreen==='cattle';
  const focusVisible=currentScreen==='focus'||visiting;
  $('timer-panel').hidden=visiting;$('garden-panel').hidden=!visiting;
  $('encouragement-panel').hidden=visiting;$('app-header').hidden=visiting;$('main-nav').hidden=visiting;
  $('cattle-back').hidden=!visiting;$('farm-dock').hidden=!visiting;
  $('focus-page').hidden=!focusVisible;$('history').hidden=currentScreen!=='history';$('settings').hidden=currentScreen!=='settings';
  for(const name of ['focus','history','settings']) {const button=$('nav-'+name);button.setAttribute('aria-current',(name===currentScreen||(name==='focus'&&visiting))?'page':'false');}
  if(currentScreen==='settings')fillSettings();
  if(currentScreen==='history')renderHistory();
  document.body.classList.toggle('farm-view',focusVisible);
  document.body.classList.toggle('cattle-view',visiting);
  if(updateAddress && window.location)window.location.hash=currentScreen;
  window.scrollTo?.(0,0);
}
for(const screen of ['focus','history','settings'])$('nav-'+screen).addEventListener('click',()=>showScreen(screen));
$('see-cattle').addEventListener('click',()=>{showScreen('cattle');$('cattle-back').focus();});
$('cattle-back').addEventListener('click',()=>{showScreen('focus');$('see-cattle').focus();});
window.addEventListener('hashchange',()=>showScreen(window.location.hash.slice(1),false));
function complete(finished) {if (!finished) return; if (timer.lastSession) {farm.credit(timer.lastSession);journal.add(timer.lastSession);timer.lastSession=null;renderHistory();} ring(); announce(finished === 'focus' ? `Beautifully done, ${nickname || 'friend'}. Your rest is ready.` : `Ready for a fresh little start, ${nickname || 'friend'}?`); persist();}
function saveEarly() {complete(timer.tick()); farm.credit(timer.record());journal.add(timer.record()); renderHistory();}
function renderHistory() {
  const entries = journal.entries;
  const completed = entries.filter(e=>e.status==='completed').length;
  const seconds = entries.reduce((sum,e)=>sum+e.focusedSeconds,0);
  $('history-total').textContent = entries.length ? `${completed} completed · ${Math.floor(seconds/3600)}h ${Math.floor(seconds%3600/60)}m focused` : 'No sessions yet.';
  const list = $('session-list'); list.replaceChildren();
  if (!entries.length) {const empty = document.createElement('p');empty.className='history-empty';empty.textContent='Finish a focus session to see it here.';list.append(empty);}
  for (const entry of entries.slice(0,historyLimit)) {
    const row=document.createElement('article');row.className='session-entry';
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 40 40');icon.setAttribute('aria-hidden','true');const use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href','#tomato');icon.append(use);
    const detail=document.createElement('div'); const title=document.createElement('h3');title.textContent=entry.task || 'Focus session'; const date=document.createElement('p');date.textContent=new Date(entry.endedAt).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});detail.append(title,date);
    const duration=document.createElement('div');duration.className='session-duration';duration.textContent=entry.focusedSeconds>=60 ? `${Math.floor(entry.focusedSeconds/60)}m ${entry.focusedSeconds%60 ? entry.focusedSeconds%60+'s' : ''}` : `${entry.focusedSeconds}s`;const status=document.createElement('span');status.textContent=entry.status;duration.append(status);row.append(icon,detail,duration);list.append(row);
  }
  $('history-more').hidden=entries.length<=historyLimit;
}
$('history-more').addEventListener('click',()=>{historyLimit+=20;renderHistory();});
function greet() {$('cheer').textContent=`You can do it, ${nickname || 'friend'}!`;$('session-quote').textContent=sessionQuotes[quoteIndex];$('greeting').textContent=`One thing at a time, ${nickname || 'friend'}. The rest can wait a little.`;$('header-note').textContent=nickname ? `Hi, ${nickname}` : 'Your focus space';}
function chooseNickname(name) {nickname=name.trim().slice(0,24)||'friend';greet();persist();$('welcome').close();}
$('welcome-form').addEventListener('submit',e=>{e.preventDefault();chooseNickname($('nickname').value);});
$('welcome-skip').addEventListener('click',()=>chooseNickname('friend'));
$('welcome').addEventListener('cancel',e=>{e.preventDefault();chooseNickname('friend');});
$('fullscreen').addEventListener('click',async()=>{try {if(document.fullscreenElement) await document.exitFullscreen();else if(document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();else announce('Fullscreen is unavailable in this browser.');}catch{announce('This browser couldn’t open fullscreen. The timer still works.');}});
document.addEventListener('fullscreenchange',()=>{const active=!!document.fullscreenElement;$('fullscreen').setAttribute('aria-pressed',String(active));$('fullscreen').textContent=active?'↙ leave fullscreen':'↗ fullscreen focus';});
function draw() {
  farm.credit(timer.record());renderFarm();
  const mins = String(Math.floor(timer.remaining / 60)).padStart(2, '0'); const secs = String(timer.remaining % 60).padStart(2, '0');
  $('clock').innerHTML = `${mins}<span>:</span>${secs}`;
  $('clock').setAttribute('aria-label', `${Number(mins)} minutes ${Number(secs)} seconds remaining`);
  document.title = `${mins}:${secs} · ${timer.mode === 'focus' ? 'Focus' : 'Rest'} — Little Pause`;
  const paused = !timer.running && timer.remaining < timer.durations[timer.mode] * 60;
  $('start').querySelector('span').textContent = timer.running ? 'Pause' : paused ? 'Resume' : timer.mode === 'focus' ? 'Start focus' : 'Start break';
  $('start').querySelector('path').setAttribute('d', timer.running ? 'M5 3H8V17H5ZM12 3H15V17H12Z' : 'M6 3L16 10L6 17Z');
  $('timer-caption').textContent = timer.running ? (timer.mode === 'focus' ? 'Focus session in progress' : 'Take a break') : paused ? 'Paused — ready when you are' : timer.mode === 'focus' ? 'Ready to start' : 'Your break is ready';
  document.body.classList.toggle('rest-mode', timer.mode !== 'focus');
  document.querySelectorAll('.tab').forEach(tab => {const active = tab.dataset.mode === timer.mode; tab.classList.toggle('active', active); tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1;});
  $('session-count').textContent = timer.today;
  const signature = `${timer.today}`;
  if ($('tomatoes').dataset.count !== signature) {$('tomatoes').dataset.count = signature; $('tomatoes').innerHTML = Array.from({length: Math.max(4, Math.min(timer.today + 1, 8))}, (_, i) => `<svg class="${i < timer.today ? '' : 'empty'}" viewBox="0 0 40 40"><use href="#tomato"/></svg>`).join('');}
}
function toggle() {unlockAudio(); if (timer.running) complete(timer.pause()); else {if(native) {try {native.clearEarlyEnd();}catch{}} timer.start(Date.now(),$('task').value);if(timer.mode==='focus' && timer.sessionId!==quoteSessionId){if(quoteSessionId)quoteIndex=(quoteIndex+1)%sessionQuotes.length;quoteSessionId=timer.sessionId;greet();}} persist(); draw();}
$('task').value = typeof saved.task === 'string' ? saved.task.slice(0, 90) : '';
$('task').addEventListener('input', persist);
$('start').addEventListener('click', toggle);
$('reset').addEventListener('click', () => {saveEarly();timer.reset(); persist(); draw();});
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => {if(timer.mode===tab.dataset.mode)return;saveEarly(); timer.select(tab.dataset.mode); persist(); draw();}));
document.querySelector('.tabs').addEventListener('keydown', e => {if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; e.preventDefault(); const tabs = [...document.querySelectorAll('.tab')]; const index = tabs.indexOf(document.activeElement); const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; tabs[next].click(); tabs[next].focus();});
function preferences() {document.body.classList.toggle('still', still); $('sound').textContent = sound ? 'On' : 'Off'; $('sound').setAttribute('aria-pressed', String(sound)); $('motion').textContent = still ? 'Off' : 'On'; $('motion').setAttribute('aria-pressed', String(!still));}
$('sound').addEventListener('click', () => {sound = !sound; preferences(); persist(); if (sound) {unlockAudio(); ring();}});
$('motion').addEventListener('click', () => {still = !still; preferences(); persist();});
$('settings-open').addEventListener('click',()=>showScreen('settings'));
$('settings-close').addEventListener('click',()=>showScreen('focus'));
$('settings-form').addEventListener('submit',e=>{
  e.preventDefault();
  const changed=Object.keys(timer.durations).some(mode=>Number($('settings-form').elements[mode].value)!==timer.durations[mode]);
  if(changed){saveEarly();for(const mode of Object.keys(timer.durations))timer.durations[mode]=Number($('settings-form').elements[mode].value);timer.reset();}
  nickname=$('nickname-setting').value.trim().slice(0,24)||'friend';greet();persist();draw();showScreen('focus');announce('Settings saved.');
});
let catTimeout;
document.querySelectorAll('[data-cat]').forEach(cat => cat.addEventListener('click', () => {$('cat-speech').textContent = cat.dataset.cat; $('cat-speech').classList.add('show'); clearTimeout(catTimeout); catTimeout = setTimeout(() => $('cat-speech').classList.remove('show'), 3500);}));
document.addEventListener('keydown', e => {if(e.key==='Escape'&&currentScreen==='cattle'&&!document.querySelector('dialog[open]')){showScreen('focus');$('see-cattle').focus();return;}if (currentScreen === 'focus' && e.code === 'Space' && !e.repeat && !document.querySelector('dialog[open]') && !['INPUT', 'TEXTAREA', 'BUTTON', 'SELECT', 'A'].includes(document.activeElement.tagName)) {e.preventDefault(); toggle();}});
function update() {const before = timer.remaining; const day = timer.day; const finished=timer.tick();complete(finished); if (finished || before !== timer.remaining || day !== timer.day) {draw(); persist();}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible') {checkNativeEnd();}update();});
window.addEventListener('pagehide', persist);
preferences();greet();renderHistory();checkNativeEnd();complete(timer.tick());draw();showScreen(window.location?.hash.slice(1)||'focus',false);if(!nickname)$('welcome').showModal();
setInterval(update, 250);

function getGuardState() {try {return JSON.parse(native.getGuardState());}catch{return {enabled:false,allApps:true,selected:[]};}}
function checkNativeEnd() {if(!native)return;const state=getGuardState();if(timer.sessionId && state.endedSessionId===timer.sessionId){complete(timer.pause(state.endedAt || Date.now()));journal.add(timer.record('ended early',state.endedAt || Date.now()));farm.credit(timer.record('ended early',state.endedAt || Date.now()));timer.reset();renderHistory();draw();persist();announce('Focus ended early. Your time is in the scrapbook.');}}

function renderFarm() {
  renderFarmDock();
  const stageNames=['Seed','Sprout','Sapling','Young tree','Fruit tree'];
  const kinds={apple:'Apple',orange:'Orange',peach:'Peach'};
  const colors={apple:['#df7967','#bd5c4f'],orange:['#efa64d','#d18a35'],peach:['#efa38c','#d17c6c']};
  for(const [index,name] of ['seed','sprout','sapling','young','mature'].entries())$('tree-'+name).setAttribute('display',farm.stage===index?'inline':'none');
  $('tree-fruit').setAttribute('display',farm.ready>0?'inline':'none');
  if(farm.kind){$('tree-fruit').setAttribute('fill',colors[farm.kind][0]);$('tree-fruit').setAttribute('stroke',colors[farm.kind][1]);}
  document.body.classList.toggle('tree-growing',farm.kind && timer.running && timer.mode==='focus');
  $('tree-status').textContent=farm.kind?`${kinds[farm.kind]} tree · ${stageNames[farm.stage]}`:'Your farm starts with one tree';
  $('tree-progress-text').textContent=!farm.kind?'Choose a fruit tree to plant':farm.ready?`${farm.ready} ${farm.ready===1?'fruit ready':'fruits ready'} to harvest`:`${Math.ceil(farm.untilHarvest/60)} focus min to ${farm.harvested?'next':'first'} harvest`;
  $('tree-progress').value=farm.ready?1500:farm.seconds%1500;
  $('plant-action').textContent=!farm.kind?'Plant a tree':farm.ready?'Harvest':'Growing';
  $('plant-action').disabled=!!farm.kind&&!farm.ready;
  $('fruit-stock').textContent=`${farm.fruit} fruit`;
  $('fruit-stock').setAttribute('aria-label',`${farm.fruit} fruit in storage`);
}
function treeAction(){
  if(!farm.kind){$('plant-dialog').showModal();return;}
  const harvested=farm.harvest();
  if(harvested){renderFarm();persist();announce(`${harvested} ${farm.kind}${harvested===1?'':farm.kind==='peach'?'es':'s'} harvested and saved. Your tree keeps growing!`);}
  else announce(`${Math.floor(farm.seconds/60)} focused minutes for your ${farm.kind} tree. Short sessions add up, too.`);
}
$('plant-action').addEventListener('click',treeAction);
$('tree-open').addEventListener('click',treeAction);
$('plant-close').addEventListener('click',()=>$('plant-dialog').close());
for(const kind of treeKinds)$('plant-'+kind).addEventListener('click',()=>{complete(timer.tick());if(farm.plant(kind,timer.record())){renderFarm();persist();$('plant-dialog').close();announce(`Your ${kind} tree is planted. Focus minutes will help it grow.`);}});
$('dog-hello').addEventListener('click',()=>{$('cat-speech').textContent='Pip: I’ll keep watch while you focus. Woof!';$('cat-speech').classList.add('show');clearTimeout(catTimeout);catTimeout=setTimeout(()=>$('cat-speech').classList.remove('show'),3500);});

function renderFarmDock(){
  $('farm-dock').classList.toggle('is-collapsed',farmDockCollapsed);
  $('farm-dock-details').inert=farmDockCollapsed;
  $('farm-dock-details').setAttribute('aria-hidden',String(farmDockCollapsed));
  $('farm-dock-toggle').setAttribute('aria-expanded',String(!farmDockCollapsed));
  $('farm-dock-toggle').setAttribute('aria-label',farmDockCollapsed?'Show tree panel':'Hide tree panel');
  $('farm-dock-label').textContent=farmDockCollapsed?(farm.ready?'Tree · harvest ready ↑':'Tree ↑'):'Hide tree panel ↓';
}
function setFarmDockCollapsed(collapsed){farmDockCollapsed=collapsed;renderFarmDock();persist();}
$('farm-dock-toggle').addEventListener('click',()=>setFarmDockCollapsed(!farmDockCollapsed));
let dockTouchY=null;
$('farm-dock-toggle').addEventListener('touchstart',event=>{dockTouchY=event.touches[0]?.clientY??null;},{passive:true});
$('farm-dock-toggle').addEventListener('touchend',event=>{
  if(dockTouchY===null)return;
  const delta=(event.changedTouches[0]?.clientY??dockTouchY)-dockTouchY;
  dockTouchY=null;
  if(Math.abs(delta)>25){event.preventDefault();setFarmDockCollapsed(delta>0);}
},{passive:false});
$('farm-dock-toggle').addEventListener('touchcancel',()=>{dockTouchY=null;});

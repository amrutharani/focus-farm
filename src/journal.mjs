export class FocusJournal {
  constructor(entries = []) {
    this.entries = Array.isArray(entries) ? entries.filter(e => e && typeof e.id === 'string' && Number.isFinite(e.startedAt) && Number.isFinite(e.endedAt) && e.endedAt >= e.startedAt && Number.isFinite(e.focusedSeconds) && e.focusedSeconds > 0 && ['completed','ended early'].includes(e.status)).map(e => ({id:e.id, startedAt:e.startedAt, endedAt:e.endedAt, focusedSeconds:Math.min(7200,Math.round(e.focusedSeconds)), task:typeof e.task === 'string' ? e.task.slice(0,90) : '', status:e.status})).slice(0,2000) : [];
  }
  add(entry) {if (!entry || this.entries.some(e=>e.id===entry.id)) return; const valid = new FocusJournal([entry]).entries; if(valid.length) this.entries = [...valid,...this.entries].sort((a,b)=>b.endedAt-a.endedAt).slice(0,2000);}
  snapshot() {return this.entries;}
}

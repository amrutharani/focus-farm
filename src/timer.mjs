export const defaults = { focus: 25, short: 5, long: 15 };
export const dayKey = () => {const d = new Date(); return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;};
export class GardenTimer {
  constructor(saved = {}, now = Date.now()) {
    if (!saved || typeof saved !== "object") saved = {};
    this.durations = {...defaults};
    for (const mode of Object.keys(defaults)) {
      const n = Number(saved.durations?.[mode]);
      if (Number.isInteger(n) && n >= 1 && n <= (mode === 'short' ? 60 : 120)) this.durations[mode] = n;
    }
    this.mode = Object.hasOwn(defaults, saved.mode) ? saved.mode : 'focus';
    this.completed = Number.isSafeInteger(saved.completed) && saved.completed >= 0 ? saved.completed : 0;
    this.today = saved.day === dayKey() && Number.isSafeInteger(saved.today) && saved.today >= 0 ? saved.today : 0;
    this.day = dayKey();
    this.remaining = Number.isFinite(saved.remaining) && saved.remaining > 0 ? Math.ceil(Math.min(saved.remaining, this.durations[this.mode] * 60)) : this.durations[this.mode] * 60;
    this.deadline = saved.running === true && Number.isFinite(saved.deadline) && saved.deadline <= now + this.durations[this.mode] * 60000 ? saved.deadline : null;
    this.running = this.deadline !== null;
    this.startedAt = Number.isFinite(saved.startedAt) ? saved.startedAt : null;
    this.sessionId = typeof saved.sessionId === 'string' ? saved.sessionId : null;
    this.focusTask = typeof saved.focusTask === 'string' ? saved.focusTask.slice(0,90) : '';
    this.lastSession = null;
  }
  tick(now = Date.now()) {
    if (this.day !== dayKey()) {this.day = dayKey(); this.today = 0;}
    if (!this.running) return null;
    this.remaining = Math.max(0, Math.ceil((this.deadline - now) / 1000));
    if (this.remaining > 0) return null;
    const finished = this.mode;
    const session = this.record('completed', this.deadline);
    if (finished === 'focus') {this.completed++; this.today++;}
    this.select(finished === 'focus' ? (this.completed % 4 === 0 ? 'long' : 'short') : 'focus');
    this.lastSession = session;
    return finished;
  }
  start(now = Date.now(), task = '') {if (this.running) return;
    if (this.mode === 'focus' && !this.sessionId) {
      this.startedAt = now; this.sessionId = `${now}-${Math.random().toString(36).slice(2)}`; this.focusTask = String(task).slice(0,90);
    }
    this.deadline = now + this.remaining * 1000; this.running = true;}
  pause(now = Date.now()) {const finished = this.tick(now); this.running = false; this.deadline = null; return finished;}
  select(mode) {if (!Object.hasOwn(defaults, mode)) return; this.mode = mode; this.remaining = this.durations[mode] * 60; this.running = false; this.deadline = null; this.startedAt = null; this.sessionId = null; this.focusTask = '';}
  record(status = 'ended early', now = Date.now()) {
    if (this.mode !== 'focus' || !this.sessionId) return null;
    const focusedSeconds = status === 'completed' ? this.durations.focus * 60 : this.durations.focus * 60 - this.remaining;
    if (focusedSeconds <= 0) return null;
    return {id:this.sessionId, startedAt:this.startedAt, endedAt:Math.max(now,this.startedAt), focusedSeconds, task:this.focusTask, status};
  }
  reset() {this.select(this.mode);}
  snapshot() {return {startedAt:this.startedAt, sessionId:this.sessionId, focusTask:this.focusTask, durations: this.durations, mode: this.mode, remaining: this.remaining, deadline: this.deadline, running: this.running, completed: this.completed, today: this.today, day: this.day};}
}

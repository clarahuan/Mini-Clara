const { randomUUID } = require('node:crypto');
class Timer {
  constructor(active = null, clock = () => performance.now(), wall = () => Date.now()) {
    this.active = active; this.clock = clock; this.wall = wall;
    if (active) { active.status = 'paused'; active.recovered = true; active.anchor = null; }
  }
  start({ name, category, mode, minutes }) {
    if (this.active) throw Error('请先结束或放弃当前任务');
    if (typeof name !== 'string' || !name.trim() || name.length > 120) throw Error('请输入 1–120 字任务名称');
    if (!['stopwatch', 'countdown'].includes(mode)) throw Error('计时模式无效');
    if (mode === 'countdown' && (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440)) throw Error('倒计时范围为 1–1440 分钟');
    this.active = { id: randomUUID(), name: name.trim(), category, mode, targetMs: mode === 'countdown' ? minutes * 60000 : null, startedAt: this.wall(), elapsedMs: 0, segments: [], status: 'paused', createdAt: this.wall() };
    this.resume();
  }
  elapsed() { const a = this.active; if (!a) return 0; const n = a.elapsedMs + (a.status === 'running' ? Math.max(0, this.clock() - this.anchor) : 0); return a.targetMs ? Math.min(n, a.targetMs) : n; }
  checkpoint() {
    const a = this.active; if (!a || a.status !== 'running') return;
    const n = this.elapsed(); const durationMs = n - a.elapsedMs;
    if (durationMs > 0) {
      if(this.currentSegment){this.currentSegment.endedAt=this.wall();this.currentSegment.durationMs+=durationMs;}
      else{this.currentSegment={startedAt:this.segmentWall,endedAt:this.wall(),durationMs};a.segments.push(this.currentSegment);}
    }
    a.elapsedMs = n; this.anchor = this.clock(); this.segmentWall = this.wall();
  }
  pause(reason = 'manual') { if (this.active?.status === 'running') { this.checkpoint(); this.active.status = 'paused'; this.active.pauseReason = reason; } }
  resume() { if (this.active?.status === 'paused') { this.currentSegment=null;this.anchor = this.clock(); this.segmentWall = this.wall(); this.active.status = 'running'; this.active.recovered = false; } }
  finish() {
    if (!this.active) throw Error('当前没有任务');
    this.pause(); const a = this.active; const endedAt = this.wall();
    const record = { ...a, endedAt, effectiveDurationMs: a.elapsedMs, pausedDurationMs: Math.max(0, endedAt - a.startedAt - a.elapsedMs), source: 'manual', syncStatus: 'local', version: 1, updatedAt: endedAt, notes: '' };
    this.active = null; return record;
  }
  snapshot() { return this.active ? { ...this.active, elapsedMs: this.elapsed() } : null; }
}
module.exports = { Timer };

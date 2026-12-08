const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const categories = ['专业课学习','英语学习','编程开发','Vibe Coding','嵌入式学习','家教备课','家教上课','实习准备','阅读','思维训练','娱乐','通勤','休息','其他'];
class Store {
  constructor(dir) {
    this.dir = dir; fs.mkdirSync(dir, { recursive: true }); this.warning = '';
    this.data = { schemaVersion: 1, deviceId: randomUUID(), settings: { height: 200, top: true, locked: false, animation: true, bubble: true, openAtLogin: true, movementEnabled: true }, categories, active: null, records: [] };
    const p = path.join(dir, 'data.json');
    if (fs.existsSync(p)) {
      try { this.load(p); } catch {
        fs.renameSync(p, path.join(dir, `data-damaged-${Date.now()}.json`));
        this.warning = '数据文件损坏，已保留原文件。';
        if (fs.existsSync(p + '.bak')) { try { this.load(p + '.bak'); this.warning += '已恢复上一份备份。'; } catch { this.warning += '备份也无法读取，请从外部备份恢复。'; } }
      }
    }
  }
  load(p) { const d = JSON.parse(fs.readFileSync(p, 'utf8')); if (d.schemaVersion !== 1 || !Array.isArray(d.records) || !Array.isArray(d.categories) || !d.settings || (d.active && (!Number.isFinite(d.active.elapsedMs) || !Array.isArray(d.active.segments)))) throw Error('无效数据'); this.data = { ...this.data, ...d, settings: { ...this.data.settings, ...d.settings } }; }
  save() { const p = path.join(this.dir, 'data.json'); fs.writeFileSync(p + '.tmp', JSON.stringify(this.data, null, 2)); if (fs.existsSync(p)) fs.copyFileSync(p, p + '.bak'); fs.renameSync(p + '.tmp', p); }
}
module.exports = { Store };

// Logical state is independent of available artwork. V0.1 has one master PNG.
const taskState = category => /编程|Coding|嵌入式/.test(category) ? 'typing' : /备课/.test(category) ? 'writing' : /休息|娱乐|通勤/.test(category) ? 'resting' : 'studying';
function characterState(active, temporary) { if (temporary === 'dragged') return 'dragged'; if (temporary === 'celebrating' || temporary === 'greeting') return temporary; return active ? active.status === 'running' ? taskState(active.category) : 'resting' : 'idle'; }
module.exports = { characterState };

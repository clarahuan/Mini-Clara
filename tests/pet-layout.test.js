const {test}=require('node:test');const assert=require('node:assert/strict');
const {createPetLayout,constrainPosition,positionBubble}=require('../src/pet-layout');
const g={width:1024,height:1536,left:200,right:830,top:30,bottom:1510,visibleHeight:1481};
test('拖动边界按人物可见轮廓计算，四角均可到达',()=>{
 const area={x:0,y:0,width:1536,height:824},l=createPetLayout(g,200),c=l.character;
 const top=constrainPosition({x:-10000,y:-10000},area,c),bottom=constrainPosition({x:10000,y:10000},area,c);
 assert.ok(Math.abs(top.x+c.x)<1);assert.ok(Math.abs(top.y+c.y-3)<1);
 assert.ok(Math.abs(bottom.x+c.x+c.width-area.width)<1);assert.ok(Math.abs(bottom.y+c.y+c.height-area.height)<1);
 assert.ok(top.y<0,'允许透明留白越过屏幕顶部');
});
test('气泡与人物保持固定间距，顶部自动放到人物下方',()=>{
 const area={x:0,y:0,width:1536,height:824},l=createPetLayout(g,200);
 const p=constrainPosition({x:600,y:-9999},area,l.character),below=positionBubble(l,p,area);
 assert.equal(below.placement,'below');assert.equal(below.y-l.character.y-l.character.height,8);
 assert.ok(below.y+below.height<=l.height);
 const above=positionBubble(l,{x:600,y:300},area);assert.equal(above.placement,'above');assert.equal(l.character.y-above.y-above.height,8);
});
test('多屏负坐标和边缘气泡保持在工作区',()=>{
 const area={x:-1920,y:-200,width:1920,height:1080},l=createPetLayout(g,280);
 for(const point of [{x:-9999,y:-9999},{x:9999,y:9999}]){const p=constrainPosition(point,area,l.character),b=positionBubble(l,p,area);assert.ok(p.x+b.x>=area.x+3);assert.ok(p.x+b.x+b.width<=area.x+area.width-3);assert.ok(b.x>=0);assert.ok(b.x+b.width<=l.width);}
});

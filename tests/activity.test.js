const {test}=require('node:test');const assert=require('node:assert/strict');
const {taskPose,completionSteps}=require('../src/activity');const {migrate,saveCategory}=require('../src/productivity');
test('任务共用动作，分类改名保留绑定，可手动指定',()=>{
 const categories=['专业课学习','英语学习','嵌入式学习','家教备课','编程开发','思维训练','其他'];const data={categories,records:[]};migrate(data);
 for(const category of ['嵌入式学习','家教备课','编程开发'])assert.equal(taskPose({category},data.categoryDetails),'coding');
 assert.equal(taskPose({category:'思维训练'},data.categoryDetails),'reading');
 const c=data.categoryDetails.find(c=>c.name==='嵌入式学习');saveCategory(data,{id:c.id,name:'MCU',color:'#abcdef'});assert.equal(taskPose({categoryId:c.id,category:'MCU'},data.categoryDetails),'coding');
 saveCategory(data,{id:c.id,name:'MCU',color:'#abcdef',pose:'reading'});assert.equal(taskPose({categoryId:c.id},data.categoryDetails),'reading');
 assert.throws(()=>saveCategory(data,{id:c.id,name:'不应被保存',color:'#abcdef',pose:'bad'}));assert.equal(c.name,'MCU');
 assert.deepEqual(completionSteps.map(s=>s[0]),['prepare','takeoff','apex','apexHalf','apexClosed','apexHalf','apex','descend','land','settle','celebrate']);
});

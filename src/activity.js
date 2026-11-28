const codingNames=new Set(['编程开发','Vibe Coding','嵌入式学习','家教备课','实习准备']);
const readingNames=new Set(['专业课学习','英语学习','阅读','思维训练']);
function taskPose(active,details=[]){
 const category=details.find(c=>c.id===active?.categoryId||c.name===active?.category);
 if(['standing','reading','coding'].includes(category?.pose))return category.pose;
 if(codingNames.has(active?.category)||/编程|coding|嵌入式|备课|写代码|程序开发/i.test(active?.name||''))return 'coding';
 if(readingNames.has(active?.category))return 'reading';
 return 'standing';
}
const completionSteps=[['prepare',180],['takeoff',140],['apex',140],['apexHalf',70],['apexClosed',90],['apexHalf',70],['apex',120],['descend',170],['land',180],['settle',200],['celebrate',800]];
module.exports={taskPose,completionSteps};

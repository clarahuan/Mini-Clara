const codingNames=new Set(['编程开发','Vibe Coding','嵌入式学习','家教备课','实习准备']);
const readingNames=new Set(['专业课学习','英语学习','阅读','思维训练']);
function taskPose(active,details=[]){
 const category=details.find(c=>c.id===active?.categoryId||c.name===active?.category);
 if(['standing','reading','coding'].includes(category?.pose))return category.pose;
 if(codingNames.has(active?.category)||/编程|coding|嵌入式|备课|写代码|程序开发/i.test(active?.name||''))return 'coding';
 if(readingNames.has(active?.category))return 'reading';
 return 'standing';
}
const completionSteps=[['prepare',140],['takeoff',110],['apex',80],['apexHalf',60],['apexClosed',80],['apexHalf',60],['apex',70],['descend',130],['land',150],['settle',180],['celebrate',500]];
module.exports={taskPose,completionSteps};

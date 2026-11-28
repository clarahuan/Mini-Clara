const readingCategories=new Set(['专业课学习','英语学习','阅读']);
function selectPose(active,readingAvailable,drag,readingIds=[]){if(drag?.pose)return drag.pose;return readingAvailable&&active?.status==='running'&&(readingIds.includes(active.categoryId)||readingCategories.has(active.category))?'reading':'standing';}
function groundAnchor(bounds,layout){const c=layout.character;return {x:bounds.x+c.x+c.width/2,y:bounds.y+c.y+c.height};}
function placeAtAnchor(anchor,layout){const c=layout.character;return {x:anchor.x-c.x-c.width/2,y:anchor.y-c.y-c.height};}
module.exports={selectPose,groundAnchor,placeAtAnchor};

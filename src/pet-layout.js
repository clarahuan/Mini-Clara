const BUBBLE_HEIGHT = 112, GAP = 8, RESERVE = BUBBLE_HEIGHT + GAP + 8;
function createPetLayout(g, visibleHeight) {
  const scale = visibleHeight / (g.referenceVisibleHeight??g.visibleHeight) * (g.scaleAdjustment??1);
  const imageWidth = g.width * scale, imageHeight = g.height * scale;
  // Reserve room on both sides: a screen-edge bubble must also remain inside
  // the native viewport when transparent margins extend beyond the screen.
  const width = Math.max(560, Math.ceil(imageWidth) + 2*RESERVE);
  const image = { x: (width-imageWidth)/2, y: RESERVE-g.top*scale, width:imageWidth, height:imageHeight };
  const character = { x:image.x+g.left*scale, y:RESERVE, width:((g.right??g.width-1)-g.left+1)*scale, height:g.referenceVisibleHeight?g.visibleHeight*scale:visibleHeight };
  return { width, height:Math.ceil(Math.max(image.y+image.height,character.y+character.height)+RESERVE),image,character };
}
function constrainPosition(point, area, character) {
  const minX=area.x-character.x, maxX=area.x+area.width-character.x-character.width;
  const minY=area.y-character.y+3, maxY=area.y+area.height-character.y-character.height;
  return {x:Math.round(Math.max(minX,Math.min(point.x,maxX))),y:Math.round(Math.max(minY,Math.min(point.y,maxY)))};
}
function positionBubble(layout, point, area, height=BUBBLE_HEIGHT) {
  const c=layout.character, aboveY=c.y-height-GAP;
  const above=point.y+aboveY>=area.y+4;
  const width=Math.min(264,area.width-8);
  const x=Math.max(area.x+4-point.x,Math.min((layout.width-width)/2,area.x+area.width-4-point.x-width));
  return {x:Math.round(x),y:above?aboveY:c.y+c.height+GAP,width,height,placement:above?'above':'below'};
}
module.exports={createPetLayout,constrainPosition,positionBubble};

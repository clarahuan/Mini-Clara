// Build a native Windows region from the rendered Alpha mask, in logical pixels.
// A small margin accommodates the 2px idle motion and antialiased edges.
function buildShape({ bitmap, width, height, visibleHeight }, bounds, petHeight, bubble, layout) {
  const scale = layout?layout.image.width/width:petHeight/visibleHeight;
  const ix = layout?.image.x ?? (bounds.width - width * scale) / 2;
  const iy = layout?.image.y ?? bounds.height - 8 - height * scale;
  const rects = [], previous = new Map();
  const pixel = (x, y) => {
    const px = Math.floor((x - ix) / scale), py = Math.floor((y - iy) / scale);
    return px >= 0 && py >= 0 && px < width && py < height && bitmap[(py * width + px) * 4 + 3] > 20;
  };
  for (let y = 0; y < bounds.height; y++) {
    const row = [];
    let begin = -1;
    for (let x = 0; x <= bounds.width; x++) {
      const hit = x < bounds.width && (pixel(x,y) || pixel(x-2,y) || pixel(x+2,y) || pixel(x,y-3) || pixel(x,y+3));
      if (hit && begin < 0) begin = x;
      if (!hit && begin >= 0) { row.push({x:begin,y,width:x-begin,height:1}); begin=-1; }
    }
    const next = new Map();
    for (const r of row) {
      const key = `${r.x}:${r.width}`; const old = previous.get(key);
      if (old && old.y+old.height === y) {old.height++;next.set(key,old);} else {rects.push(r);next.set(key,r);}
    }
    previous.clear();for (const [key,r] of next) previous.set(key,r);
  }
  if (bubble) {const r=layout?.bubble??{x:18,y:8,width:264,height:112};rects.push({x:Math.floor(r.x)-3,y:Math.floor(r.y)-3,width:Math.ceil(r.width)+6,height:Math.ceil(r.height)+6});}
  // Empty shapes would restore a rectangular window, so never pass [].
  return rects.length ? rects : [{x:0,y:0,width:1,height:1}];
}
module.exports = { buildShape };

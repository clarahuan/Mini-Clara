let count=0;document.getElementById('target').onclick=()=>{count++;document.getElementById('count').textContent=`已接收 ${count} 次`;console.log('HIT_TARGET_COUNT='+count);};

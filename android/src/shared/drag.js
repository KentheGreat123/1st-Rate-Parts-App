function dragHQ(){
 const b=$('floatHQ')
 let start,moved=false
 function place(x,y){b.style.left=Math.max(4,Math.min(innerWidth-b.offsetWidth-4,x))+'px';b.style.top=Math.max(4,Math.min(innerHeight-b.offsetHeight-86,y))+'px';b.style.bottom=b.style.right='auto'}
 b.onpointerdown=e=>{moved=false;start=[e.clientX,e.clientY,b.offsetLeft,b.offsetTop];b.setPointerCapture(e.pointerId)}
 b.onpointermove=e=>{if(!start)return;const dx=e.clientX-start[0],dy=e.clientY-start[1];if(Math.hypot(dx,dy)>6)moved=true;if(moved)place(start[2]+dx,start[3]+dy)}
 b.onpointerup=b.onpointercancel=()=>start=null
 b.addEventListener('click',e=>{if(moved&&e.detail){e.stopImmediatePropagation();moved=false}},true)
 window.addEventListener('resize',()=>{if(!b.hidden)place(b.offsetLeft,b.offsetTop)})
}
dragHQ()

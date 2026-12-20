function checkIdle(){
 if(!user||!optionsHQ?.team.idle||sending||saving)return
 const now=new Date(),cut=new Date();cut.setHours(19,0,0,0)
 if(now<cut)cut.setDate(cut.getDate()-1);const setting=optionsHQ.team.idle
 if(setting==='shift'?(now>=cut&&activityTime<cut.getTime()):now.getTime()-activityTime>=Number(setting)*60000)$('out').click()
}
setInterval(checkIdle,15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkIdle()})
for(const type of ['pointerdown','keydown'])document.addEventListener(type,()=>{checkIdle();activityTime=Date.now()},true)

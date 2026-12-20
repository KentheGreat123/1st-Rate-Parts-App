function taskCalendar(d,back,next){
 document.activeElement?.blur()
 paint('<div id="taskDates"><h2>Due date</h2><div class="month"><button id="prevMonth" aria-label="Previous month">‹</button><strong aria-live="polite" id="monthName"></strong><button id="nextMonth" aria-label="Next month">›</button></div><div id="daysHQ"></div><div class="dateShortcuts"><button id="dateToday">Today</button><button id="noDate">No due date</button></div><div class="dateSteps"><button class="link" id="dateBack">Back</button><button class="primary" id="dateNext"></button></div></div>')
 const iso=date=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
 const today=new Date()
 let focus=d.due?new Date(d.due+'T12:00:00'):today
 let page=new Date(focus.getFullYear(),focus.getMonth(),1,12)
 function render(){
  const y=page.getFullYear(),m=page.getMonth(),root=$('daysHQ')
  $('monthName').textContent=page.toLocaleDateString('en-US',{month:'long',year:'numeric'})
  root.innerHTML=['Su','Mo','Tu','We','Th','Fr','Sa'].map(x=>'<span>'+x+'</span>').join('')
  for(let i=0;i<page.getDay();i++)root.append(document.createElement('span'))
  const total=new Date(y,m+1,0).getDate()
  for(let i=1;i<=total;i++){
   const date=new Date(y,m,i,12),day=iso(date)
   const el=button(root,String(i),()=>{d.due=day;render()})
   el.dataset.date=day
   el.setAttribute('aria-label',date.toLocaleDateString('en-US',{dateStyle:'full'}))
   el.setAttribute('aria-pressed',String(day===d.due))
   if(day===iso(today))el.setAttribute('aria-current','date')
  }
  $('dateNext').textContent=d.due?'Next · '+new Date(d.due+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Skip'
 }
 $('prevMonth').onclick=()=>{page.setMonth(page.getMonth()-1);render()}
 $('nextMonth').onclick=()=>{page.setMonth(page.getMonth()+1);render()}
 $('dateToday').onclick=()=>{d.due=iso(today);page=new Date(today.getFullYear(),today.getMonth(),1,12);render()}
 $('noDate').onclick=()=>{d.due='';next()}
 $('dateBack').onclick=back
 $('dateNext').onclick=next
 render()
}

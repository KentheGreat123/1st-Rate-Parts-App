function bubbleGroup(parent,title,cls=''){
 const group=document.createElement('div')
 group.className='bubbleList '+cls
 if(title){const caption=document.createElement('h3');caption.textContent=title;parent.append(caption)}
 parent.append(group)
 return group
}
function bubbleChoice(group,label,detail,fn){
 const b=button(group,'',fn)
 b.className='choiceHQ'
 b.innerHTML='<span>'+esc(label)+'</span>'+(detail?'<small>'+esc(detail)+'</small>':'')
 return b
}
function filterChoices(root,placeholder){
 const input=document.createElement('input')
 input.type='search';input.placeholder=placeholder;input.setAttribute('aria-label',placeholder)
 const empty=document.createElement('small');empty.textContent='No matches';empty.hidden=true
 root.append(input,empty)
 input.oninput=()=>{
 const q=input.value.trim().toLowerCase()
 for(const row of root.querySelectorAll('.choiceHQ'))row.hidden=!row.textContent.toLowerCase().includes(q)
 empty.hidden=!!root.querySelector('.choiceHQ:not([hidden])')
 }
}

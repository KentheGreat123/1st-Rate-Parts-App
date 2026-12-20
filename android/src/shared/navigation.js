function closeMenu(){
 if($('moreSheet').open)$('moreSheet').close()
 $('moreSections').setAttribute('aria-expanded','false')
}
$('moreSections').onclick=()=>{
 endReader()
 $('moreSheet').showModal()
 $('moreSections').setAttribute('aria-expanded','true')
}
$('hideMenu').onclick=closeMenu
$('moreSheet').onclose=()=>{if(!$('moreSheet').open)$('moreSections').setAttribute('aria-expanded','false')}
$('moreSheet').onclick=e=>{
 if(e.target!==$('moreSheet'))return
 const rect=e.target.getBoundingClientRect()
 if(e.clientY<rect.top||e.clientX<rect.left||e.clientX>rect.right)closeMenu()
}
window.dismissPartsMenu=()=>{
 if(joiningHQ)return true
 if(catalogHQ.back())return true; if(sheet.open){if(!sending&&!saving)closeSheet();return true}
 if(!$('moreSheet').open)return false
 closeMenu();return true
}
function markSection(){
 const nested=$('moreSheet').contains($(tab))
 $('moreSections').classList.toggle('on',nested)
 $('moreSections').setAttribute('aria-label',nested?'Menu, current section '+$(tab).textContent:'Menu')
 for(const b of document.querySelectorAll('#bottomBar button,#moreSheet > button')){
  if(b.id!=='moreSections')b.classList.toggle('on',b.id===tab)
  if(b.id===tab)b.setAttribute('aria-current','page')
  else b.removeAttribute('aria-current')
 }
 $('estimates').hidden=data.role!=='admin'
}
function render(){
 if(data&&data.role!=='admin'&&!['home','stock','historyTab','tools','moves','settings'].includes(tab)){resetWorkspace();tab='home'}
 $('sectionName').textContent=$(tab).textContent

 if(!data)return;markSection();hubMenu();if(tab==='home')homeTiles();
 $('members').hidden=true;$('newPart').hidden=$('csvOpen').hidden=!canCreate();$('add').hidden=data.role!=='admin';$('controls').hidden=tab!=='stock';
 $('cart').hidden=data.role!=='admin';const l=$('list');$('stockActions').hidden=tab!=='stock'||data.role!=='admin';if(tab!=='stock')lastStock='';if(tab==='home'){showHome();return}if(showWorkspace())return;if(tab==='historyTab'){showHistory();return}if(tab==='tools'){showTools();return}
 if(tab==='stock'){drawStock()}else if(tab==='moves'){
 l.innerHTML='<h2>Activity</h2><small>Latest 100 stock changes</small>'+data.moves.map(x=>'<article><div class="row"><strong>'+esc(x.sku)+'</strong><b>'+(x.delta>0?'+':'')+x.delta+' → '+x.balance+'</b></div>'+esc(x.location)+' · '+esc(x.note)+'<small>'+esc(x.who)+' · '+new Date(x.stamp).toLocaleString()+'</small></article>').join('')+(data.moves.length?'':'<p>No changes yet.</p>')
 }else if(data.role==='admin'){
 l.innerHTML='<h2>Team access</h2><p>Read-only team list</p>'+data.members.map((m,i)=>'<article>'+esc(m.email)+'<div class="row"><b>'+titles[m.access]+'</b>'+'</div></article>').join('');
  }
}
const area = $("workspace");
let generation = 0,
  company = null;
function resetWorkspace() {
  closeMenu();leaveHome();resetTools();resetHistory();
  generation++;
  company = null;
  area.replaceChildren();
  area.hidden = true;
  $("list").hidden = false;
}
function showWorkspace() {
  $("estimates").hidden = data.role !== "admin";


  if (tab !== "settings" && !(tab==="estimates" && data.role==="admin"))
    return false;
  $("list").hidden = true;
  if (area.hidden) {
    area.hidden = false;
    if (tab === "settings") settingsView();
    else connect();
  }
  return true;
}

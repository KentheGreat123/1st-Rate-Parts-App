// 1st Rate theme helpers (v1.29): greeting, success chime + confetti, counting numbers.
(()=>{
  const $=id=>document.getElementById(id);
  const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;

  // greeting on Home
  const hello=document.createElement('div');hello.id='hqHello';
  const home=$('homePanel');if(home)home.prepend(hello);
  function greet(){
    const raw=($('user')&&$('user').textContent)||'';const mail=(raw.match(/[\w.+-]+@/)||[''])[0].replace('@','');
    const first=mail.split(/[._+-]/)[0];const name=first?first[0].toUpperCase()+first.slice(1):'';
    const h=new Date().getHours();const part=h<12?'Good morning':h<17?'Good afternoon':'Good evening';
    hello.innerHTML='';const sm=document.createElement('small');sm.textContent=part+(name?',':'');const b=document.createElement('b');b.textContent=$('user').dataset.first||name||'Welcome back';
    hello.append(sm,b);
  }
  greet();new MutationObserver(greet).observe($('user'),{childList:true,characterData:true,subtree:true});
})();

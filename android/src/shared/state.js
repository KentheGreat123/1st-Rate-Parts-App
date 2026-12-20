'use strict';
const $=id=>document.getElementById(id), sb=supabase.createClient('__HQ_ORIGIN__','__HQ_PUBLIC_CLIENT__',{auth:{detectSessionInUrl:false,persistSession:false}}), esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let mode='login',tab='home',user=null,data=null,channel=null,online=false,inflight=false,again=false,epoch=0,saving=false,editing=null;
const titles={admin:'Administrator',office:'Office',technician:'Technician',viewer:'Read only',disabled:'Disabled'};

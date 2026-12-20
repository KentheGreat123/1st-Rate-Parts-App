-- 1st Rate HQ | Phase 1. Apply as postgres to the reviewed existing HQ database only.
-- Commented definitions document existing checks without overwriting unrelated code.
BEGIN;
REVOKE ALL ON SCHEMA parts_hq FROM PUBLIC, anon, authenticated;

-- parts_hq.moves (request,actor,sku,location,delta,balance,note,stamp) | No policies. Default deny.
ALTER TABLE parts_hq.moves ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.moves FROM PUBLIC, anon, authenticated;

-- public.parts_signal (uid,rev)
ALTER TABLE public.parts_signal ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.parts_signal FROM PUBLIC, anon, authenticated;

-- parts_hq.stock (sku,location,description,qty,version,minimum) | No policies. Default deny.
ALTER TABLE parts_hq.stock ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.stock FROM PUBLIC, anon, authenticated;

-- parts_hq.members (uid,access,first_name) | No policies. Default deny.
ALTER TABLE parts_hq.members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.members FROM PUBLIC, anon, authenticated;

-- parts_hq.material_pilot (singleton,actor,ticket,fingerprint,company,estimate,option_id,state,reviewed_at,started_at,finished_at,external_ids,http_status) | No policies. Default deny.
ALTER TABLE parts_hq.material_pilot ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.material_pilot FROM PUBLIC, anon, authenticated;

-- parts_hq.price_reviews (company,sku,actor,ticket,fingerprint,stamp,state) | No policies. Default deny.
ALTER TABLE parts_hq.price_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.price_reviews FROM PUBLIC, anon, authenticated;

-- parts_hq.material_pilot_archive (ticket,prior_attempt,archived_at) | No policies. Default deny.
ALTER TABLE parts_hq.material_pilot_archive ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.material_pilot_archive FROM PUBLIC, anon, authenticated;

-- parts_hq.part_photos (sku,jpeg,rev,changed_by,changed_at) | No policies. Default deny.
ALTER TABLE parts_hq.part_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.part_photos FROM PUBLIC, anon, authenticated;

-- parts_hq.tools (tag,name,serial,location,holder,holder_label,due,changed,version,inspection,maintenance) | No policies. Default deny.
ALTER TABLE parts_hq.tools ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.tools FROM PUBLIC, anon, authenticated;

-- parts_hq.part_catalog (sku,description,stamp) | No policies. Default deny.
ALTER TABLE parts_hq.part_catalog ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.part_catalog FROM PUBLIC, anon, authenticated;

-- parts_hq.mail (id,sender,recipient,body,sent,seen) | No policies. Default deny.
ALTER TABLE parts_hq.mail ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.mail FROM PUBLIC, anon, authenticated;

-- parts_hq.part_uses (request,actor,job_id,job_number,sku,description,symptom,qty,unit,ahs,stamp,outcome,revision,model) | No policies. Default deny.
ALTER TABLE parts_hq.part_uses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.part_uses FROM PUBLIC, anon, authenticated;

-- parts_hq.controls (id,rev,prefs) | No policies. Default deny.
ALTER TABLE parts_hq.controls ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.controls FROM PUBLIC, anon, authenticated;

-- parts_hq.catalog (sku,rev,details,edited) | No policies. Default deny.
ALTER TABLE parts_hq.catalog ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.catalog FROM PUBLIC, anon, authenticated;

-- parts_hq.board (id,actor,kind,details,stage,stamp,changed_by) | No policies. Default deny.
ALTER TABLE parts_hq.board ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.board FROM PUBLIC, anon, authenticated;

-- parts_hq.tool_events (tag,version,action,actor,staff,holder,person,location,due,stamp,inspection,maintenance) | No policies. Default deny.
ALTER TABLE parts_hq.tool_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.tool_events FROM PUBLIC, anon, authenticated;

-- parts_hq.places (location) | No policies. Default deny.
ALTER TABLE parts_hq.places ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.places FROM PUBLIC, anon, authenticated;

-- parts_hq.preferences (uid,settings,rev) | No policies. Default deny.
ALTER TABLE parts_hq.preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.preferences FROM PUBLIC, anon, authenticated;

-- parts_hq.rules (id,settings,rev) | No policies. Default deny.
ALTER TABLE parts_hq.rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.rules FROM PUBLIC, anon, authenticated;

-- parts_hq.pending_staff (email,first_name,access,creator,expires) | No policies. Default deny.
ALTER TABLE parts_hq.pending_staff ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.pending_staff FROM PUBLIC, anon, authenticated;

-- parts_hq.team_chat (seq,id,sender,body,sent) | No policies. Default deny.
ALTER TABLE parts_hq.team_chat ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE parts_hq.team_chat FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS own_signal ON public.parts_signal;
CREATE POLICY own_signal ON public.parts_signal FOR SELECT TO authenticated USING (uid = (SELECT auth.uid()));
GRANT SELECT ON public.parts_signal TO authenticated;

-- Only the database operator publishes. No client policies or direct grants.
CREATE TABLE IF NOT EXISTS parts_hq.android_release (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 version_code integer NOT NULL CHECK(version_code>0),
 version_name text NOT NULL CHECK(version_name ~ '^[0-9]+([.][0-9]+){1,3}$'),
 download_url text NOT NULL CHECK(download_url ~ '^https://(drive[.]google[.]com/file/d/[A-Za-z0-9_-]+/view([?]usp=[A-Za-z0-9_-]+)?|github[.]com/KentheGreat123/1st-Rate-Parts-App/releases/download/[A-Za-z0-9._-]+/[A-Za-z0-9._-]+[.]apk)$'),
 required boolean NOT NULL DEFAULT false
);
ALTER TABLE parts_hq.android_release ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON parts_hq.android_release FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.parts_release_v1() RETURNS jsonb
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
 AS $$ SELECT to_jsonb(r)-'singleton' FROM parts_hq.android_release r
 WHERE EXISTS(SELECT FROM parts_hq.members WHERE uid=auth.uid() AND access IN ('admin','office','technician','viewer')) $$;
REVOKE ALL ON FUNCTION public.parts_release_v1() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_release_v1() TO authenticated;

-- public.parts_live(jsonb)
DO $$ BEGIN IF md5(btrim(replace(pg_get_functiondef('public.parts_live(jsonb)'::regprocedure),chr(13),''), E' \n\t')) NOT IN ('4525e6e7d1c48b5bc5307e3bebe88fa0','83c026f45c1776575b73534fbc930ac5') THEN RAISE EXCEPTION 'Re-review public.parts_live(jsonb) before applying'; END IF; END $$;
CREATE OR REPLACE FUNCTION public.parts_live(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 u uuid:=auth.uid(); r text; op text:=p->>'op'; k text:=upper(trim(p->>'sku')); loc text:=upper(trim(p->>'location')); descr text:=trim(p->>'description'); d integer; v integer; rid uuid; bal integer; target uuid; lvl text:=p->>'access';
begin
 select access into r from parts_hq.members where uid=u for share;
 if r is null or r='disabled' then raise exception 'Parts access required'; end if;
 if op='read' then
 return jsonb_build_object('role',r,'stock',coalesce((select jsonb_agg(s order by sku,location) from parts_hq.stock s),'[]'),
 'moves',coalesce((select jsonb_agg(m order by stamp desc) from (select sku,location,delta,balance,note,stamp,case when actor=u then 'You' when r='admin' then a.email else 'Staff' end as who from parts_hq.moves join auth.users a on actor=a.id order by stamp desc limit 100)m),'[]'),
 'members',case when r='admin' then (select jsonb_agg(jsonb_build_object('email',a.email,'access',m.access)) from parts_hq.members m join auth.users a on m.uid=a.id) else '[]'::jsonb end);
 elsif op='assign' then
 if r<>'admin' or lvl is null or lvl not in ('office','technician','viewer','disabled') then raise exception 'Administrator required'; end if;
 select id into target from auth.users where lower(email)=lower(trim(p->>'email')) and email_confirmed_at is not null and not is_anonymous and deleted_at is null;
 if target is null or target=u then raise exception 'Use another verified account'; end if;
 insert into parts_hq.members as m values(target,lvl) on conflict(uid) do update set access=excluded.access where m.access<>'admin';
 if not found then raise exception 'Protected account'; end if;
 elsif op='change' then
 if r not in ('admin','office') then raise exception 'Office or administrator required'; end if;
 d:=(p->>'delta')::integer; v:=(p->>'version')::integer; rid:=(p->>'request')::uuid;
 if coalesce(length(k),0) not between 1 and 64 or coalesce(length(loc),0) not between 1 and 60 or coalesce(length(descr),0) not between 1 and 140 or coalesce(length(trim(p->>'note')),0) not between 1 and 160 or d is null or rid is null or v is null then raise exception 'Check all fields'; end if;
 if v=0 then
 if r='technician' or d<0 then raise exception 'Office or administrator required'; end if;
 insert into parts_hq.stock values(k,loc,descr,d,1) on conflict do nothing returning qty into bal;
 else
 if d=0 then raise exception 'Enter a nonzero adjustment'; end if;
 update parts_hq.stock set qty=qty+d,version=version+1 where sku=k and location=loc and version=v and qty+d>=0 returning qty into bal;
 end if;
 if bal is null then raise exception 'Stock changed, duplicate part or insufficient quantity. Refresh and check the count.'; end if;
 insert into parts_hq.moves(request,actor,sku,location,delta,balance,note) values(rid,u,k,loc,d,bal,trim(p->>'note'));
 else raise exception 'Unknown action'; end if;
 insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access <> 'disabled' or uid=target order by uid on conflict(uid) do update set rev=sig.rev+1;
 return '{"ok":true}'::jsonb;
end $function$;
REVOKE ALL ON FUNCTION public.parts_live(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_live(jsonb) TO authenticated;

-- public.parts_photo_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_photo_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  u uuid:=auth.uid(); r text; k text:=upper(trim(p->>'sku')); img text:=p->>'jpeg'; v integer; next_rev integer;
-- begin
--  select access into r from parts_hq.members where uid=u for share;
--  if r is null or r='disabled' or coalesce(length(k),0) not between 1 and 64 then raise exception 'Access or part number required'; end if;
--  if p->>'op'='read' then
--   return coalesce((select jsonb_build_object('jpeg',jpeg,'rev',rev) from parts_hq.part_photos where sku=k),'{"rev":0}'::jsonb);
--  end if;
--  if r not in ('admin','office') or p->>'op' is distinct from 'save' then raise exception 'Office or administrator required'; end if;
--  if coalesce(length(img),0) not between 16 and 700000 or img not like '/9j/%' or img ~ '[^a-zA-Z0-9+/=]' or right(encode(substring(decode(img,'base64') from greatest(1,length(decode(img,'base64'))-1)),'hex'),4)<>'ffd9' then raise exception 'Invalid image'; end if;
--  v:=(p->>'rev')::integer;
--  if v=0 then
--  insert into parts_hq.part_photos(sku,jpeg,rev,changed_by) values(k,img,1,u) on conflict do nothing returning rev into next_rev;
--  else
--  update parts_hq.part_photos set jpeg=img,rev=rev+1,changed_by=u,changed_at=now() where sku=k and rev=v returning rev into next_rev;
--  end if;
--  if next_rev is null then raise exception 'Photo changed. Reopen the part.'; end if;
--  return jsonb_build_object('rev',next_rev);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_photo_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_photo_v1(jsonb) TO authenticated;

-- public.parts_price_gate(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_price_gate(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare u uuid:=(p->>'actor')::uuid; t uuid; c text:=p->>'company'; s text:=upper(trim(p->>'sku')); f text:=p->>'fingerprint';
-- begin
--  perform 1 from parts_hq.members where uid=u and access='admin' for share;
--  if not found then raise exception 'Administrator required'; end if;
--  if p->>'op'='review' then
--  insert into parts_hq.price_reviews as r values(c,s,u,gen_random_uuid(),f,clock_timestamp(),'review')
--  on conflict(company,sku) do update set ticket=excluded.ticket,actor=u,fingerprint=f,stamp=excluded.stamp,state='review'
--  where r.state<>'pending' returning ticket into t;
--  elsif p->>'op'='reserve' then
--  update parts_hq.price_reviews set state='pending' where company=c and sku=s and actor=u and fingerprint=f and state='review' and stamp>clock_timestamp()-interval '5 minutes' and ticket=(p->>'ticket')::uuid returning ticket into t;
--  elsif p->>'op'='finish' then
--  update parts_hq.price_reviews set state='verified' where company=c and sku=s and actor=u and state='pending' and ticket=(p->>'ticket')::uuid returning ticket into t;
--  end if;
--  return jsonb_build_object('ok',t is not null,'ticket',t);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_price_gate(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_price_gate(jsonb) TO service_role;

-- public.parts_pilot_gate(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_pilot_gate(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  u uuid := (p->>'actor')::uuid; k text:=p->>'op'; t uuid:=(p->>'ticket')::uuid;
--  r parts_hq.material_pilot;
-- begin
--  if k in ('review','reserve') then
--    perform 1 from parts_hq.members where uid=u and access='admin' for share;
--    if not found then raise exception 'Denied';end if;
--  end if;
--  if k='review' then
--    select * into r from parts_hq.material_pilot
--     where singleton and actor=u and company=p->>'company' and estimate=p->>'estimate'
--       and p->>'number'='1614' and state in ('review','verified') for update;
--    if not found then return jsonb_build_object('ok',false); end if;
--    if r.state='verified' then
--      insert into parts_hq.material_pilot_archive(ticket,prior_attempt) values(r.ticket,to_jsonb(r));
--    end if;
--    update parts_hq.material_pilot set ticket=gen_random_uuid(),fingerprint=p->>'fingerprint',
--     reviewed_at=clock_timestamp(),option_id=p->>'option',state='review',started_at=null,finished_at=null,external_ids=null,http_status=null
--     where singleton returning * into r;
--  elsif k='reserve' then
--    update parts_hq.material_pilot set state='pending',started_at=clock_timestamp()
--    where p->>'number'='1614' and actor=u and ticket=t and state='review' and reviewed_at>clock_timestamp()-interval '5 minutes'
--      and company=p->>'company' and estimate=p->>'estimate' and option_id=p->>'option' and fingerprint=p->>'fingerprint'
--    returning * into r;
--  elsif k='finish' and (p->>'state') in ('verified','uncertain') then
--    update parts_hq.material_pilot set state=p->>'state',finished_at=clock_timestamp(),external_ids=p->'ids',http_status=(p->>'status')::int
--    where actor=u and ticket=t and state='pending' returning * into r;
--  end if;
--  if r.ticket is null then return jsonb_build_object('ok',false);end if;
--  return jsonb_build_object('ok',true,'ticket',r.ticket);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_pilot_gate(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_pilot_gate(jsonb) TO service_role;

-- public.parts_tools_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_tools_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  u uuid:=auth.uid(); r text; staffname text; op text:=p->>'op';
--  k text:=upper(trim(p->>'tag')); nm text:=trim(p->>'name'); sn text:=nullif(trim(p->>'serial'),'');
--  loc text:=nullif(trim(p->>'location'),''); dest uuid; label text; deadline date; t parts_hq.tools%rowtype;
-- begin
--  select m.access,a.email into r,staffname from parts_hq.members m join auth.users a on a.id=m.uid
--  where m.uid=u and a.deleted_at is null and a.email_confirmed_at is not null and not a.is_anonymous for share of m;
--  if r is null or r='disabled' then raise exception 'Parts access required'; end if;
--  if op='read' then
--   return jsonb_build_object('items',coalesce((select jsonb_agg(to_jsonb(x)-'holder' order by x.tag) from parts_hq.tools x),'[]'),
--    'team',case when r in ('admin','office') then coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'email',a.email) order by a.email)
--     from parts_hq.members m join auth.users a on a.id=m.uid where m.access<>'disabled' and a.deleted_at is null and a.email_confirmed_at is not null and not a.is_anonymous),'[]') else '[]'::jsonb end);
--  end if;
--  if op='history' then
--   return coalesce((select jsonb_agg(to_jsonb(e)-'actor'-'holder' order by e.version desc) from parts_hq.tool_events e where e.tag=k),'[]');
--  end if;
--  if r not in ('admin','office') then raise exception 'Office or admin required'; end if;
--  if coalesce(length(k),0) not between 1 and 40 or length(loc)>80 or length(sn)>80 then raise exception 'Invalid tool details'; end if;
--  if op='add' then
--   if coalesce(length(nm),0) not between 1 and 100 then raise exception 'Enter a tool name'; end if;
--   insert into parts_hq.tools(tag,name,serial,location) values(k,nm,sn,loc) returning * into t;
--  elsif op in ('assign','return') then
--   select * into t from parts_hq.tools where tag=k for update;
--   if not found or t.version is distinct from (p->>'version')::integer or (t.holder is null)<>(op='assign') then raise exception 'Tool changed'; end if;
--   if op='assign' then
--    dest:=(p->>'person')::uuid;
--    select a.email into label from parts_hq.members m join auth.users a on a.id=m.uid where m.uid=dest and m.access<>'disabled'
--     and a.deleted_at is null and a.email_confirmed_at is not null and not a.is_anonymous for share of m;
--    if label is null then raise exception 'Choose an active member'; end if;
--    deadline:=nullif(p->>'due','')::date;
--   end if;
--   update parts_hq.tools set holder=dest,holder_label=label,due=deadline,location=loc,changed=now(),version=version+1 where tag=k returning * into t;
--  else raise exception 'Invalid action'; end if;
--  insert into parts_hq.tool_events(tag,version,action,actor,staff,holder,person,location,due)
--  values(k,t.version,op,u,staffname,t.holder,t.holder_label,loc,t.due);
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return jsonb_build_object('ok',true);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_tools_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_tools_v1(jsonb) TO authenticated;

-- public.parts_csv_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_csv_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SET search_path TO ''
-- AS $function$
-- declare
--  rowdata jsonb; n integer; role_name text;
-- begin
--  if jsonb_typeof(p) is distinct from 'array' then raise exception 'Expected rows'; end if;
--  n:=jsonb_array_length(p);
--  if n not between 1 and 2000 then raise exception 'Use 1 to 2000 rows'; end if;
--  role_name:=public.parts_live('{"op":"read"}'::jsonb)->>'role';
--  if coalesce(role_name,'') not in ('admin','office') then raise exception 'Office or administrator required'; end if;
--  if exists(select 1 from jsonb_array_elements(p) t(x) group by upper(trim(x->>'sku')),upper(trim(x->>'location')) having count(*)>1) then raise exception 'Duplicate part and location'; end if;
--  for rowdata in select x from jsonb_array_elements(p) t(x) order by x->>'sku',x->>'location' loop
--    if jsonb_typeof(rowdata) is distinct from 'object' then raise exception 'Invalid row'; end if;
--    perform public.parts_live(rowdata || jsonb_build_object('op','change','note','CSV inventory import'));
--  end loop;
--  return jsonb_build_object('ok',true,'count',n);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_csv_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_csv_v1(jsonb) TO authenticated;

-- public.parts_transfer_v1(jsonb)
DO $$ BEGIN IF md5(btrim(replace(pg_get_functiondef('public.parts_transfer_v1(jsonb)'::regprocedure),chr(13),''), E' \n\t')) NOT IN ('ff48bfd9fe641e103f9c7d4a6a338371','4791b3fb9acc006aa4bf06358a79f22e') THEN RAISE EXCEPTION 'Re-review public.parts_transfer_v1(jsonb) before applying'; END IF; END $$;
CREATE OR REPLACE FUNCTION public.parts_transfer_v1(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 snapshot jsonb; src jsonb; dst jsonb;
 k text:=upper(trim(p->>'sku')); a text:=upper(trim(p->>'from')); b text:=upper(trim(p->>'to'));
 n integer:=(p->>'qty')::integer; change jsonb; result jsonb;
begin
 if coalesce(n,0)<1 or coalesce(length(a),0)=0 or coalesce(length(b),0) not between 1 and 60 or a=b then
  raise exception 'Choose different locations and a positive quantity.';
 end if;
 snapshot:=public.parts_live('{"op":"read"}'::jsonb);
 if coalesce(snapshot->>'role','') not in ('admin','office') then raise exception 'Stock access required.'; end if;
 select x into src from jsonb_array_elements(snapshot->'stock') s(x) where x->>'sku'=k and x->>'location'=a;
 select x into dst from jsonb_array_elements(snapshot->'stock') s(x) where x->>'sku'=k and x->>'location'=b;
 if src is null or (src->>'version')::integer is distinct from (p->>'sourceVersion')::integer or
 coalesce((dst->>'version')::integer,0) is distinct from (p->>'targetVersion')::integer or n>(src->>'qty')::integer
 then raise exception 'Stock changed. Refresh and review the quantities.'; end if;
 if dst is null and snapshot->>'role'='technician' then raise exception 'Ask the office to add the location.'; end if;
 if n>2147483647-coalesce((dst->>'qty')::integer,0) then raise exception 'Destination count is too high.';end if;
 -- Consistent lock order. Both versioned operations commit together.
 for change in select x from (values
 (jsonb_build_object('location',a,'delta',-n,'version',src->'version','description',src->>'description','note','Transfer to '||b)),
 (jsonb_build_object('location',b,'delta',n,'version',coalesce((dst->>'version')::integer,0),'description',coalesce(dst->>'description',src->>'description'),'note','Transfer from '||a))
 ) s(x) order by x->>'location' loop
  result:=public.parts_live(change||jsonb_build_object('op','change','sku',k,'request',gen_random_uuid()));
  if result->>'ok' is distinct from 'true' then raise exception 'Transfer failed.';end if;
 end loop;
 return jsonb_build_object('ok',true);
end $function$;
REVOKE ALL ON FUNCTION public.parts_transfer_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_transfer_v1(jsonb) TO authenticated;

-- public.parts_minimum_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_minimum_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  r text; n integer:=(p->>'minimum')::integer;
-- begin
--  select access into r from parts_hq.members where uid=auth.uid() for share;
--  if coalesce(r,'') not in ('admin','office') then raise exception 'Office or administrator required'; end if;
--  if n is null or n<0 then raise exception 'Minimum must be zero or more'; end if;
--  update parts_hq.stock set minimum=n,version=version+1
--  where sku=p->>'sku' and location=p->>'location' and version=(p->>'version')::integer;
--  if not found then raise exception 'Stock changed. Refresh and try again.'; end if;
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return jsonb_build_object('ok',true);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_minimum_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_minimum_v1(jsonb) TO authenticated;

-- public.parts_history_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_history_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  u uuid:=auth.uid(); r text; op text:=p->>'op'; k text:=upper(trim(p->>'sku')); d text; j jsonb; s text;
-- begin
--  select access into r from parts_hq.members where uid=u for share;
--  if coalesce(r,'') not in ('admin','office','technician','viewer') then raise exception 'Sign in required'; end if;
--  if op='read' then
--  return coalesce((select jsonb_agg(t order by latest desc nulls last,sku) from (
--  select c.sku,c.description,count(distinct a.job_id) jobs,max(a.stamp) latest
--  from parts_hq.part_catalog c left join parts_hq.part_uses a using(sku) group by c.sku
--  ) t),'[]');
--  elsif op='detail' then
--  return coalesce((select jsonb_agg(t order by stamp desc) from (
--  select job_number,symptom,qty,unit,ahs,stamp from parts_hq.part_uses where sku=k
--  ) t),'[]');
--  elsif op='symptoms' then
--  return coalesce((select jsonb_agg(label order by related desc,recent desc,label) from (
--  select (array_agg(symptom order by stamp desc))[1] label,bool_or(sku=k) related,max(stamp) recent
--  from parts_hq.part_uses group by lower(symptom)) t),'[]');
--  end if;
--  if r<>'admin' or op is null or op not in ('remember','record') then raise exception 'Administrator required'; end if;
--  if op='remember' then p:=jsonb_build_object('items',jsonb_build_array(p));
--  elsif coalesce(length(trim(p->>'job_id')),0) not between 1 and 160 or coalesce(length(trim(p->>'job_number')),0) not between 1 and 64 then raise exception 'Select a job'; end if;
--  if coalesce(jsonb_array_length(p->'items'),0) not between 1 and 500 then raise exception 'Choose parts'; end if;
--  for j in select value from jsonb_array_elements(p->'items') order by upper(trim(value->>'sku')) loop
--  k:=upper(trim(j->>'sku'));d:=trim(j->>'description');
--  if coalesce(length(k),0) not between 1 and 64 or coalesce(length(d),0) not between 1 and 140 then raise exception 'Check part and description';end if;
--  insert into parts_hq.part_catalog as c(sku,description) values(k,d) on conflict(sku) do update set description=d,stamp=now() where c.description='';
--  if op='record' then
--  s:=trim(regexp_replace(j->>'symptom','[[:space:]]+',' ','g'));
--  if coalesce(length(s),0) not between 1 and 120 then raise exception 'Enter a symptom';end if;
--  insert into parts_hq.part_uses(request,actor,job_id,job_number,sku,description,symptom,qty,unit,ahs)
--  values((j->>'request')::uuid,u,p->>'job_id',p->>'job_number',k,d,s,(j->>'qty')::numeric,j->>'unit',(j->>'ahs')::boolean)
--  on conflict(request) do nothing;
--  if not found and not exists(select from parts_hq.part_uses a where a.request=(j->>'request')::uuid and
--  (a.actor,a.job_id,a.job_number,a.sku,a.description,a.symptom,a.qty,a.unit,a.ahs)=(u,p->>'job_id',p->>'job_number',k,d,s,(j->>'qty')::numeric,j->>'unit',(j->>'ahs')::boolean))
--  then raise exception 'Already recorded. Check Parts history.'; end if;
--  end if;
--  end loop;
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return jsonb_build_object('ok',true);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_history_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_history_v1(jsonb) TO authenticated;

-- public.parts_hq_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_hq_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  u uuid:=auth.uid(); r text; op text:=p->>'op'; d jsonb:=p->'details'; pref jsonb;
--  sku1 text:=d->>'sku'; k text:=p->>'kind'; dest text:=p->>'stage'; item parts_hq.board; mgr boolean;
-- begin
--  select access into r from parts_hq.members where uid=u for share;
--  if coalesce(r,'') not in ('admin','office','technician','viewer') then raise exception 'Parts access required';end if;
--  mgr:=r in ('admin','office');
--  if op='read' then
--  return jsonb_build_object('policy',(select to_jsonb(c) from parts_hq.controls c),
--  'cards',coalesce((select jsonb_agg(to_jsonb(c)) from parts_hq.catalog c),'[]'),
--  'work',coalesce((select jsonb_agg(to_jsonb(b) order by stamp desc) from parts_hq.board b where (mgr or actor=u) and (stage not in ('Done','Declined') or stamp>now()-interval '30 days')),'[]'));
--  end if;
--  if op in ('prefs','card','create') and (jsonb_typeof(d) is distinct from 'object' or length(d::text)>4000 or exists(select from jsonb_each(d) where jsonb_typeof(value) not in ('string','boolean') or length(value::text)>520)) then raise exception 'Check the details';end if;
--  if op='prefs' and r='admin' then
--  if exists(select from jsonb_each(d) where case when key in ('runner','zips','vanMin','shopMin') then jsonb_typeof(value)<>'string' else key not in ('low','count','pickup','jobOnly','partRun','runHideVan','runApprove','defaults') or jsonb_typeof(value)<>'boolean' end)
--  or coalesce(d->>'zips','') !~ '^([0-9]{5}(, *[0-9]{5})*)?$' or coalesce(d->>'vanMin','0') !~ '^[0-9]{1,5}$' or coalesce(d->>'shopMin','0') !~ '^[0-9]{1,5}$' then raise exception 'Check ZIP codes and minimums';end if;
--  update parts_hq.controls set prefs=d,rev=rev+1 where rev=(p->>'rev')::int;
--  if not found then raise exception 'Settings changed. Reopen HQ.';end if;
--  elsif op='card' and mgr then
--  if coalesce(length(trim(sku1)),0) not between 1 and 64 or coalesce(length(trim(d->>'name')),0)=0 then raise exception 'Part and description required';end if;
--  if (p->>'rev')::int=0 then insert into parts_hq.catalog values(sku1,1,d,now());
--  else update parts_hq.catalog set details=d,rev=rev+1,edited=now() where sku=sku1 and rev=(p->>'rev')::int;
--  if not found then raise exception 'Part changed. Reopen HQ.';end if;end if;
--  elsif op='create' and r<>'viewer' and k in ('Run','Order','Task') then
--  select prefs into pref from parts_hq.controls for share;
--  if coalesce(length(trim(d->>'name')),0)=0 or (k<>'Task' and (coalesce(length(trim(sku1)),0) not between 1 and 64 or coalesce(d->>'qty','') !~ '^[1-9][0-9]{0,4}$')) then raise exception 'Check title, part and quantity';end if;
--  if k<>'Task' and not mgr and pref->>'jobOnly'='true' and (trim(coalesce(d->>'job',''))='' or trim(coalesce(d->>'model',''))='' or trim(coalesce(d->>'symptom',''))='') then raise exception 'Job, model and symptom required';end if;
--  if k='Order' and (trim(coalesce(d->>'supplier',''))='' or (d->>'method'='Pickup' and pref->>'pickup' is distinct from 'true')) then raise exception 'Check supplier and delivery';end if;
--  if k='Run' then
--  if pref->>'partRun' is distinct from 'true' or not exists(select from parts_hq.stock where sku=sku1 and location=d->>'source' and qty>=(d->>'qty')::int) then raise exception 'Run unavailable or insufficient stock';end if;
--  if coalesce(pref->>'zips','')<>'' and not coalesce(d->>'zip','')=any(regexp_split_to_array(pref->>'zips',', *')) then raise exception 'Outside run area';end if;
--  if pref->>'runHideVan'='true' and (coalesce(d->>'van','')='' or exists(select from parts_hq.stock where sku=sku1 and split_part(location,' · ',1)=d->>'van' and qty>0)) then raise exception 'Select van or use available van stock';end if;
--  d:=d||jsonb_build_object('runner',pref->>'runner');
--  end if;
--  insert into parts_hq.board values((p->>'id')::uuid,u,k,d,case when k='Task' or (k='Run' and pref->>'runApprove'='false') then 'Ready' else 'Pending' end,now(),u);
--  elsif op='stage' then
--  select * into item from parts_hq.board where id=(p->>'id')::uuid for update;
--  if not found or not (mgr or (item.actor=u and item.kind='Task' and r='technician')) or item.stage is distinct from p->>'from' or dest is null or not
--  ((item.stage='Pending' and dest in ('Ready','Declined')) or (item.stage='Ready' and dest=case item.kind when 'Run' then 'Dispatched' when 'Order' then 'Ordered' else 'Done' end) or (item.stage in ('Ordered','Dispatched') and dest='Done')) then raise exception 'Check access or reload the queue';end if;
--  update parts_hq.board set stage=dest,changed_by=u,stamp=now() where id=item.id;
--  else raise exception 'Access denied'; end if;
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return '{"saved":true}';
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_hq_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_hq_v1(jsonb) TO authenticated;

-- parts_hq.given(text)
-- CREATE OR REPLACE FUNCTION parts_hq.given(addr text)
--  RETURNS text
--  LANGUAGE sql
--  STABLE
--  SET search_path TO ''
-- AS $function$
--  select coalesce((select coalesce(m.first_name, nullif(split_part(trim(coalesce(to_jsonb(a)->'raw_user_meta_data'->>'first_name',to_jsonb(a)->'raw_user_meta_data'->>'full_name','')),' ',1),'')) from auth.users a join parts_hq.members m on m.uid=a.id where a.email=addr limit 1),nullif(initcap(split_part(split_part(split_part(addr,'@',1),'.',1),'_',1)),''),'Member')
-- $function$;
REVOKE ALL ON FUNCTION parts_hq.given(text) FROM PUBLIC,anon,authenticated;

-- public.parts_hub_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_hub_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  me uuid:=auth.uid(); r text; op text:=p->>'op'; peer uuid; q text:=left(trim(coalesce(p->>'q','')),100);
--  skip_rows int:=greatest(0,coalesce((p->>'offset')::int,0));
-- begin
--  select access into r from parts_hq.members where uid=me for share;
--  if coalesce(r,'') not in ('admin','office','technician','viewer') then raise exception 'Parts access required';end if;
--  if op='name' and r='admin' then
--  update parts_hq.members set first_name=trim(p->>'name') where uid=(p->>'peer')::uuid and length(trim(p->>'name')) between 1 and 48 and trim(p->>'name') !~ '[@[:cntrl:]]';
--  if not found then raise exception 'Check first name';end if;
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return '{"saved":true}';
--  end if;
--  if op='directory' and r='admin' then
--  return (select jsonb_agg(jsonb_build_object('id',uid,'name',parts_hq.given(email),'role',access,'email',email) order by email) from parts_hq.members join auth.users on uid=id);
--  end if;
--  if op='ledger' then
--  return coalesce((select jsonb_agg(to_jsonb(m) order by stamp desc,request) from
--  (select request,sku,location,delta,balance,note,stamp,case when actor=me then 'You' when r='admin' then parts_hq.given(a.email) else 'Staff' end as who
--  from parts_hq.moves join auth.users a on actor=a.id
--  where (q='' or case when p->>'exact'='yes' then lower(sku)=lower(q) else strpos(lower(concat_ws(' ',sku,location,note)),lower(q))>0 end)
--  order by stamp desc,request limit 41 offset skip_rows)m),'[]');
--  end if;
--  if op='badge' then return jsonb_build_object('first',(select parts_hq.given(email) from auth.users where id=me),'unread',(select count(*) from parts_hq.mail where recipient=me and seen is null));end if;
--  if op='contacts' then
--  return coalesce((select jsonb_agg(jsonb_build_object('id',uid,'name',parts_hq.given(email),'role',access,
--  'unread',(select count(*) from parts_hq.mail where recipient=me and sender=uid and seen is null),
--  'last',(select max(sent) from parts_hq.mail where (recipient=me and sender=uid) or (sender=me and recipient=uid))))
--  from parts_hq.members join auth.users on uid=id where uid<>me and access<>'disabled' and deleted_at is null),'[]');
--  end if;
--  peer:=(p->>'peer')::uuid;
--  if peer=me or not exists(select from parts_hq.members where uid=peer and access<>'disabled') then raise exception 'Select an active team member';end if;
--  if op='send' and r<>'viewer' then
--  insert into parts_hq.mail(id,sender,recipient,body) values((p->>'id')::uuid,me,peer,trim(p->>'body'));
--  insert into public.parts_signal as sig(uid) values(peer) on conflict(uid) do update set rev=sig.rev+1;
--  return '{"sent":true}';
--  elsif op='thread' then
--  return coalesce((select jsonb_agg(to_jsonb(m) order by sent,id) from
--  (select id,sent,body,sender=me as mine from parts_hq.mail where (sender=me and recipient=peer) or (sender=peer and recipient=me)
--  order by sent desc,id desc limit 50 offset skip_rows)m),'[]');
--  elsif op='seen' then
--  update parts_hq.mail set seen=clock_timestamp() where recipient=me and sender=peer and seen is null and id in (select value::uuid from jsonb_array_elements_text(p->'ids'));
--  return '{"ok":true}';
--  end if;
--  raise exception 'Access denied';
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_hub_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_hub_v1(jsonb) TO authenticated;

-- public.parts_tools_v2(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_tools_v2(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  u uuid:=auth.uid(); r text; staffname text; op text:=p->>'op';
--  k text:=upper(trim(p->>'tag')); nm text:=trim(p->>'name'); sn text:=nullif(trim(p->>'serial'),'');
--  loc text:=nullif(trim(p->>'location'),''); dest uuid; label text; deadline date; t parts_hq.tools%rowtype;
-- begin
--  select m.access,a.email into r,staffname from parts_hq.members m join auth.users a on a.id=m.uid
--  where m.uid=u and a.deleted_at is null and a.email_confirmed_at is not null and not a.is_anonymous for share of m;
--  if r is null or r='disabled' then raise exception 'Parts access required'; end if;
--  if op='read' then
--   return jsonb_build_object('items',coalesce((select jsonb_agg((to_jsonb(x)-'holder')||jsonb_build_object('holder_label',case when x.holder_label is not null then parts_hq.given(x.holder_label) end) order by x.tag) from parts_hq.tools x),'[]'),
--    'team',case when r in ('admin','office') then coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'name',parts_hq.given(a.email)) order by a.email)
--     from parts_hq.members m join auth.users a on a.id=m.uid where m.access<>'disabled' and a.deleted_at is null and a.email_confirmed_at is not null and not a.is_anonymous),'[]') else '[]'::jsonb end);
--  end if;
--  if op='history' then
--   return coalesce((select jsonb_agg((to_jsonb(e)-'actor'-'holder')||jsonb_build_object('person',parts_hq.given(e.person),'staff',parts_hq.given(e.staff)) order by e.version desc) from parts_hq.tool_events e where e.tag=k),'[]');
--  end if;
--  if r not in ('admin','office') then raise exception 'Office or admin required'; end if;
--  if coalesce(length(k),0) not between 1 and 40 or length(loc)>80 or length(sn)>80 then raise exception 'Invalid tool details'; end if;
--  if op in ('add','schedule') and (coalesce(p->>'inspection','') !~ '^([0-9]{4}-[0-9]{2}-[0-9]{2})?$' or coalesce(p->>'maintenance','') !~ '^([0-9]{4}-[0-9]{2}-[0-9]{2})?$') then raise exception 'Check dates';end if;
--  if op='schedule' then
--   update parts_hq.tools set inspection=nullif(p->>'inspection','')::date,maintenance=nullif(p->>'maintenance','')::date,version=version+1 where tag=k and version=(p->>'version')::int returning * into t;
--   if not found then raise exception 'Tool changed';end if;
--  elsif op='add' then
--   if coalesce(length(nm),0) not between 1 and 100 then raise exception 'Enter a tool name'; end if;
--   insert into parts_hq.tools(tag,name,serial,location,inspection,maintenance) values(k,nm,sn,loc,nullif(p->>'inspection','')::date,nullif(p->>'maintenance','')::date) returning * into t;
--  elsif op in ('assign','return') then
--   select * into t from parts_hq.tools where tag=k for update;
--   if not found or t.version is distinct from (p->>'version')::integer or (t.holder is null)<>(op='assign') then raise exception 'Tool changed'; end if;
--   if op='assign' then
--    dest:=(p->>'person')::uuid;
--    select a.email into label from parts_hq.members m join auth.users a on a.id=m.uid where m.uid=dest and m.access<>'disabled'
--     and a.deleted_at is null and a.email_confirmed_at is not null and not a.is_anonymous for share of m;
--    if label is null then raise exception 'Choose an active member'; end if;
--    deadline:=nullif(p->>'due','')::date;
--   end if;
--   update parts_hq.tools set holder=dest,holder_label=label,due=deadline,location=loc,changed=now(),version=version+1 where tag=k returning * into t;
--  else raise exception 'Invalid action'; end if;
--  insert into parts_hq.tool_events(tag,version,action,actor,staff,holder,person,location,due,inspection,maintenance)
--  values(k,t.version,op,u,staffname,t.holder,t.holder_label,t.location,t.due,t.inspection,t.maintenance);
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return jsonb_build_object('ok',true);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_tools_v2(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_tools_v2(jsonb) TO authenticated;

-- public.parts_places_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_places_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  r text; src text:=upper(trim(coalesce(p->>'old',''))); dst text:=upper(trim(p->>'location')); whole boolean:=p->>'whole'='yes'; names text[]; snapshot jsonb;
-- begin
--  select access into r from parts_hq.members where uid=auth.uid() for share;
--  if coalesce(r,'') not in ('admin','office','technician','viewer') then raise exception 'Parts access required';end if;
--  if p->>'op'='read' then return coalesce((select jsonb_agg(location order by location) from parts_hq.places),'[]');end if;
--  if r not in ('admin','office') or p->>'op' is distinct from 'save' then raise exception 'Office or admin required';end if;
--  if dst is null or length(dst) not between 1 and 60 or dst ~ '[[:cntrl:]]' or (whole and strpos(dst,' · ')>0) or src=dst then raise exception 'Check location name';end if;
--  lock table parts_hq.places,parts_hq.stock in share row exclusive mode;
--  if exists(select from (select location from parts_hq.places union select location from parts_hq.stock)x where location=dst or (whole and split_part(location,' · ',1)=dst)) then raise exception 'Location already exists. Choose a different name.';end if;
--  if src='' then insert into parts_hq.places values(dst);
--  else
--  select array_agg(location order by location) into names from (select location from parts_hq.places union select location from parts_hq.stock)x where location=src or (whole and split_part(location,' · ',1)=src);
--  select coalesce(jsonb_agg(jsonb_build_array(sku,location,version) order by sku,location),'[]') into snapshot from parts_hq.stock where location=any(names);
--  if names is null or not (snapshot @> (p->'rows') and snapshot <@ (p->'rows')) or p->'rows' is null or to_jsonb(names) is distinct from p->'names' then raise exception 'Locations changed. Refresh before renaming.';end if;
--  if exists(select from unnest(names)n where length(dst||substr(n,length(src)+1))>60) then raise exception 'Use a shorter name';end if;
--  if exists(select from parts_hq.board where kind='Run' and stage not in ('Declined','Done') and details->>'source'=any(names)) then raise exception 'Finish active runs for this location first';end if;
--  update parts_hq.stock set location=dst||substr(location,length(src)+1),version=version+1 where location=any(names);
--  delete from parts_hq.places where location=any(names);
--  insert into parts_hq.places select dst||substr(n,length(src)+1) from unnest(names)n;
--  end if;
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return '{"saved":true}';
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_places_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_places_v1(jsonb) TO authenticated;

-- public.parts_hub_v2(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_hub_v2(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  me uuid:=auth.uid(); r text; op text:=p->>'op'; peer uuid; q text:=left(trim(coalesce(p->>'q','')),100);
--  skip_rows int:=greatest(0,coalesce((p->>'offset')::int,0));
-- begin
--  select access into r from parts_hq.members where uid=me for share;
--  if coalesce(r,'') not in ('admin','office','technician','viewer') then raise exception 'Parts access required';end if;
--  if op='name' and r='admin' then
--  update parts_hq.members set first_name=trim(p->>'name') where uid=(p->>'peer')::uuid and length(trim(p->>'name')) between 1 and 48 and trim(p->>'name') !~ '[@[:cntrl:]]';
--  if not found then raise exception 'Check first name';end if;
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return '{"saved":true}';
--  end if;
--  if op='directory' and r='admin' then
--  return (select jsonb_agg(jsonb_build_object('id',uid,'name',parts_hq.given(email),'role',access,'email',email) order by email) from parts_hq.members join auth.users on uid=id);
--  end if;
--  if op='ledger' then
--  return coalesce((select jsonb_agg(to_jsonb(m) order by stamp desc,request) from
--  (select request,sku,location,delta,balance,note,stamp,case when actor=me then 'You' when r='admin' then parts_hq.given(a.email) else 'Staff' end as who
--  from parts_hq.moves join auth.users a on actor=a.id
--  where (q='' or case when p->>'exact'='yes' then lower(sku)=lower(q) else strpos(lower(concat_ws(' ',sku,location,note)),lower(q))>0 end)
--  order by stamp desc,request limit 41 offset skip_rows)m),'[]');
--  end if;
--  if op='badge' then return jsonb_build_object('first',(select parts_hq.given(email) from auth.users where id=me),'unread',(select count(*) from parts_hq.mail where recipient=me and seen is null));end if;
--  if op='contacts' then
--  return coalesce((select jsonb_agg(jsonb_build_object('id',uid,'name',parts_hq.given(email),'role',access,
--  'unread',(select count(*) from parts_hq.mail where recipient=me and sender=uid and seen is null),
--  'last',(select max(sent) from parts_hq.mail where (recipient=me and sender=uid) or (sender=me and recipient=uid))))
--  from parts_hq.members join auth.users on uid=id where uid<>me and access<>'disabled' and deleted_at is null),'[]');
--  end if;
--  peer:=(p->>'peer')::uuid;
--  if not exists(select from parts_hq.members where uid=peer and access<>'disabled') then raise exception 'Select an active team member';end if;
--  if op='send' and r<>'viewer' then
--  insert into parts_hq.mail(id,sender,recipient,body,seen) values((p->>'id')::uuid,me,peer,trim(p->>'body'),case when peer=me then now() end);
--  insert into public.parts_signal as sig(uid) values(peer) on conflict(uid) do update set rev=sig.rev+1;
--  return '{"sent":true}';
--  elsif op='thread' then
--  return coalesce((select jsonb_agg(to_jsonb(m) order by sent,id) from
--  (select id,sent,body,sender=me as mine from parts_hq.mail where (sender=me and recipient=peer) or (sender=peer and recipient=me)
--  order by sent desc,id desc limit 50 offset skip_rows)m),'[]');
--  elsif op='seen' then
--  update parts_hq.mail set seen=clock_timestamp() where recipient=me and sender=peer and seen is null and id in (select value::uuid from jsonb_array_elements_text(p->'ids'));
--  return '{"ok":true}';
--  end if;
--  raise exception 'Access denied';
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_hub_v2(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_hub_v2(jsonb) TO authenticated;

-- public.parts_history_v2(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_history_v2(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  u uuid:=auth.uid(); r text; op text:=p->>'op'; k text:=upper(trim(p->>'sku')); d text; j jsonb; s text;
-- begin
--  select access into r from parts_hq.members where uid=u for share;
--  if coalesce(r,'') not in ('admin','office','technician','viewer') then raise exception 'Sign in required'; end if;
--  if op='result' and r in ('admin','office') then
--  update parts_hq.part_uses set model=nullif(upper(trim(p->>'model')),''),outcome=p->>'outcome',revision=revision+1 where request=(p->>'request')::uuid and revision=(p->>'revision')::int;
--  if not found then raise exception 'Reopen history before saving'; end if;
--  return '{"ok":true}';
--  elsif op='model' then
--  return coalesce((select jsonb_agg(t order by stamp desc) from (
--  select sku,description,job_id,job_number,symptom,outcome,stamp from parts_hq.part_uses where model=upper(trim(p->>'model')) and model is not null
--  ) t),'[]');
--  elsif op='read' then
--  return coalesce((select jsonb_agg(t order by latest desc nulls last,sku) from (
--  select c.sku,c.description,count(distinct a.job_id) jobs,max(a.stamp) latest
--  from parts_hq.part_catalog c left join parts_hq.part_uses a using(sku) group by c.sku
--  ) t),'[]');
--  elsif op='detail' then
--  return coalesce((select jsonb_agg(t order by stamp desc) from (
--  select request,revision,job_number,model,outcome,symptom,qty,unit,ahs,stamp from parts_hq.part_uses where sku=k
--  ) t),'[]');
--  elsif op='symptoms' then
--  return coalesce((select jsonb_agg(label order by related desc,recent desc,label) from (
--  select (array_agg(symptom order by stamp desc))[1] label,bool_or(sku=k) related,max(stamp) recent
--  from parts_hq.part_uses group by lower(symptom)) t),'[]');
--  end if;
--  if r<>'admin' or op is null or op not in ('remember','record') then raise exception 'Administrator required'; end if;
--  if op='remember' then p:=jsonb_build_object('items',jsonb_build_array(p));
--  elsif coalesce(length(trim(p->>'job_id')),0) not between 1 and 160 or coalesce(length(trim(p->>'job_number')),0) not between 1 and 64 then raise exception 'Select a job'; end if;
--  if coalesce(jsonb_array_length(p->'items'),0) not between 1 and 500 then raise exception 'Choose parts'; end if;
--  for j in select value from jsonb_array_elements(p->'items') order by upper(trim(value->>'sku')) loop
--  k:=upper(trim(j->>'sku'));d:=trim(j->>'description');
--  if coalesce(length(k),0) not between 1 and 64 or coalesce(length(d),0) not between 1 and 140 then raise exception 'Check part and description';end if;
--  insert into parts_hq.part_catalog as c(sku,description) values(k,d) on conflict(sku) do update set description=d,stamp=now() where c.description='';
--  if op='record' then
--  s:=trim(regexp_replace(j->>'symptom','[[:space:]]+',' ','g'));
--  if coalesce(length(s),0) not between 1 and 120 then raise exception 'Enter a symptom';end if;
--  insert into parts_hq.part_uses(request,actor,job_id,job_number,sku,description,symptom,qty,unit,ahs,model,outcome)
--  values((j->>'request')::uuid,u,p->>'job_id',p->>'job_number',k,d,s,(j->>'qty')::numeric,j->>'unit',(j->>'ahs')::boolean,nullif(upper(trim(j->>'model')),''),coalesce(j->>'outcome','unknown'))
--  on conflict(request) do nothing;
--  if not found and not exists(select from parts_hq.part_uses a where a.request=(j->>'request')::uuid and a.outcome=coalesce(j->>'outcome','unknown') and a.model is not distinct from nullif(upper(trim(j->>'model')),'') and
--  (a.actor,a.job_id,a.job_number,a.sku,a.description,a.symptom,a.qty,a.unit,a.ahs)=(u,p->>'job_id',p->>'job_number',k,d,s,(j->>'qty')::numeric,j->>'unit',(j->>'ahs')::boolean))
--  then raise exception 'Already recorded. Check Parts history.'; end if;
--  end if;
--  end loop;
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return jsonb_build_object('ok',true);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_history_v2(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_history_v2(jsonb) TO authenticated;

-- public.parts_preferences_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_preferences_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare
--  u uuid:=auth.uid();r text;op text:=p->>'op';cfg jsonb:=p->'settings';policy jsonb;v int:=(p->>'rev')::int;hits jsonb:='[]';dates jsonb:='[]';w jsonb;
-- begin
--  select access into r from parts_hq.members where uid=u for share;
--  if coalesce(r,'') not in ('admin','office','technician','viewer') then raise exception 'Sign in required';end if;
--  if op='read' then
--  select settings into policy from parts_hq.rules;
--  if policy->'usage' is not null then
--  select coalesce(jsonb_agg(to_jsonb(x)),'[]') into hits from (
--  select a.sku,count(distinct a.job_id) jobs,(z.val->>'days')::int days from parts_hq.part_uses a cross join jsonb_array_elements(policy->'usage') z(val)
--  where z.val->>'enabled'='true' and (z.val->>'sku'='' or z.val->>'sku'=a.sku)
--  and a.stamp>=now()-make_interval(days=>(z.val->>'days')::int)
--  group by a.sku,z.val having count(distinct a.job_id)>=(z.val->>'times')::int limit 200)x;
--  end if;
--  select coalesce(jsonb_agg(jsonb_build_object('name',name,'tag',tag,'due',least(inspection,maintenance,due))),'[]') into dates from parts_hq.tools where holder=u and least(inspection,maintenance,due)<=current_date+7;
--  return jsonb_build_object('my',coalesce((select settings from parts_hq.preferences where uid=u),'{}'),'rev',coalesce((select rev from parts_hq.preferences where uid=u),0),'team',policy,'version',(select rev from parts_hq.rules),'mine',(select jsonb_agg(tag) from parts_hq.tools where holder=u),'usage',hits,'dates',dates);
--  end if;
--  if jsonb_typeof(cfg) is distinct from 'object' or length(cfg::text)>12000 then raise exception 'Check settings';end if;
--  if op='personal' then
--  insert into parts_hq.preferences(uid) values(u) on conflict do nothing;
--  update parts_hq.preferences set settings=cfg,rev=rev+1 where uid=u and rev=v;
--  elsif op='team' and r='admin' then
--  if coalesce(cfg->>'cutoff','') not in ('','12','14','16') or coalesce(cfg->>'idle','') not in ('','30','240','shift') or coalesce(cfg->>'cap','') !~ '^([0-9]{1,7})?$' or jsonb_typeof(cfg->'usage') is distinct from 'array' or jsonb_array_length(cfg->'usage')>20 then raise exception 'Check team settings';end if;
--  for w in select value from jsonb_array_elements(cfg->'usage') loop
--  if coalesce(w->>'days','') not in ('7','14','30','60','90') or coalesce(w->>'times','') !~ '^[1-9][0-9]{0,3}$' or length(w->>'sku')>64 then raise exception 'Check usage rule';end if;
--  end loop;
--  update parts_hq.rules set settings=cfg,rev=rev+1 where rev=v;
--  else raise exception 'Admin required';end if;
--  if not found then raise exception 'Settings changed. Reopen settings.';end if;
--  return jsonb_build_object('ok',true,'rev',v+1);
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_preferences_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_preferences_v1(jsonb) TO authenticated;

-- public.parts_staff_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_staff_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare me uuid:=auth.uid(); addr text:=lower(trim(p->>'email')); who text:=trim(p->>'name'); role_name text:=p->>'role'; staff parts_hq.pending_staff; target uuid;
-- begin
--  if p->>'op'='activate' then
--  select lower(email) into addr from auth.users where id=me and email_confirmed_at is not null and deleted_at is null and is_anonymous is not true;
--  select * into staff from parts_hq.pending_staff where email=addr and expires>now() for update;
--  if not found then return '{"added":false}';end if;
--  if not exists(select 1 from parts_hq.members where uid=staff.creator and access='admin') then raise exception 'Invite expired';end if;
--  insert into parts_hq.members(uid,first_name,access) values(me,staff.first_name,staff.access) on conflict do nothing;
--  if not found then raise exception 'Already listed';end if;
--  delete from parts_hq.pending_staff where email=addr;
--  insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
--  return '{"added":true}';
--  end if;
--  if not exists(select 1 from parts_hq.members where uid=me and access='admin' for share) then raise exception 'Admin required';end if;
--  if p->>'op'='list' then return coalesce((select jsonb_agg(to_jsonb(t)) from parts_hq.pending_staff t where expires>now()),'[]');end if;
--  if p->>'op'='cancel' then delete from parts_hq.pending_staff where email=addr;return '{"ok":true}';end if;
--  if p->>'op' is distinct from 'invite' or coalesce(role_name,'') not in ('office','technician','viewer') or length(who) not between 1 and 48 or who ~ '[@[:cntrl:]]' or addr !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or length(addr)>254 then raise exception 'Check name, email and role';end if;
--  if exists(select 1 from parts_hq.members m join auth.users a on a.id=m.uid where lower(a.email)=addr) then raise exception 'Already a team member';end if;
--  delete from parts_hq.pending_staff where email=addr and expires<=now();
--  insert into parts_hq.pending_staff(email,first_name,access,creator) values(addr,who,role_name,me);
--  return jsonb_build_object('ok',true,'existing',exists(select 1 from auth.users where lower(email)=addr and email_confirmed_at is not null and deleted_at is null));
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_staff_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_staff_v1(jsonb) TO authenticated;

-- public.parts_team_chat_v1(jsonb)
-- CREATE OR REPLACE FUNCTION public.parts_team_chat_v1(p jsonb)
--  RETURNS jsonb
--  LANGUAGE plpgsql
--  SECURITY DEFINER
--  SET search_path TO ''
-- AS $function$
-- declare me uuid:=auth.uid(); role_name text; mid uuid; msg text;
-- begin
--  select access into role_name from parts_hq.members where uid=me for share;
--  if coalesce(role_name,'') not in ('admin','office','technician') then raise exception 'Active team membership required';end if;
--  if p->>'op'='send' then
--   mid:=(p->>'id')::uuid; msg:=trim(p->>'body');
--   insert into parts_hq.team_chat(id,sender,body) values(mid,me,msg) on conflict(id) do nothing;
--   if not exists(select from parts_hq.team_chat where id=mid and sender=me and body=msg) then raise exception 'Message conflict';end if;
--   return jsonb_build_object('id',mid);
--  elsif p->>'op'='read' then
--   return (select coalesce(jsonb_agg(to_jsonb(m) order by m.seq),'[]'::jsonb) from (
--    select t.seq,t.id,t.body,t.sent,t.sender=me as mine,parts_hq.given(u.email) as name
--    from parts_hq.team_chat t join auth.users u on u.id=t.sender
--    where t.seq<coalesce((p->>'before')::bigint,9223372036854775807)
--    order by t.seq desc limit 50) m);
--  end if;
--  raise exception 'Invalid operation';
-- end $function$;
REVOKE ALL ON FUNCTION public.parts_team_chat_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_team_chat_v1(jsonb) TO authenticated;
COMMIT;

-- Edge checks. Gateway verify_jwt=true for all three. Private constant values omitted.

-- hq-invite/index.ts
-- const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Content-Type':'application/json'}
-- Deno.serve(async req=>{
--  const reply=(status:string)=>new Response(JSON.stringify({status}),{headers})
--  if(req.method==='OPTIONS')return reply('ok')
--  const auth=req.headers.get('Authorization')
--  if(!auth||req.method!=='POST')return reply('denied')
--  const base=Deno.env.get('SUPABASE_URL')!,secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
--  try{
--  const {email,name,role}=await req.json()
--  if(typeof email!=='string'||typeof name!=='string'||typeof role!=='string')return reply('invalid')
--  const r=await fetch(base+'/rest/v1/rpc/parts_staff_v1',{method:'POST',headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify({p:{op:'invite',email,name,role}})})
--  if(!r.ok)return reply('denied')
--  const info=await r.json()
--  if(!info.ok)return reply('denied')
--  if(info.existing)return reply('existing')
--  const invite=await fetch(base+'/auth/v1/invite',{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify({email:email.trim().toLowerCase()})})
--  return reply(invite.ok?'sent':'pending')
--  }catch{return reply('unknown')}
-- })

-- parts-estimates/handler.mjs
-- const validId = (s) =>
--   typeof s === "string" && /^[A-Za-z0-9_-]{1,150}$/.test(s);
-- const text = (s) => (typeof s === "string" ? s : "");
-- const name = (c) =>
--   [text(c?.first_name), text(c?.last_name)].join(" ").trim() ||
--   text(c?.company);
-- const addr = (a) =>
--   [a?.street, a?.street_line_2, a?.city, a?.state, a?.zip]
--     .map(text)
--     .filter(Boolean)
--     .join(", ");
-- class Problem extends Error {}
-- function ensure(ok, msg = "Unexpected response") {
--   if (!ok) throw new Problem(msg);
-- }
-- export async function read(input, key, send = fetch) {
--   const { op, id, option, page = 1, q } = input;
--   ensure(
--     [
--       "company",
--       "customers",
--       "estimates",
--       "estimate",
--       "lines",
--       "lookup",
--     ].includes(op),
--     "Invalid request",
--   );
--   ensure(key, "HCP key missing in Supabase");
--   ensure(
--     Number.isSafeInteger(page) && page > 0 && page <= 10000,
--     "Invalid page",
--   );
--   if (op === "lookup") {
--     ensure(
--       ["jobs", "estimates"].includes(input.kind) &&
--         typeof input.number === "string" &&
--         /^[A-Za-z0-9_-]{1,50}$/.test(input.number),
--       "Check the number",
--     );
--     if (id !== undefined) ensure(validId(id), "Invalid customer");
--   } else if (op === "customers")
--     ensure(
--       text(q).trim().length >= 2 && q.length <= 100,
--       "Enter at least two characters",
--     );
--   else if (op !== "company") ensure(validId(id), "Invalid ID");
--   if (op === "lines") ensure(validId(option), "Invalid option");
--   const get = async (path, query = {}) => {
--     const url = new URL("https://api.housecallpro.com" + path);
--     url.search = new URLSearchParams(query);
--     for (let attempt = 0; attempt < 3; attempt++) {
--       try {
--         const r = await send(url, {
--           method: "GET",
--           headers: {
--             Authorization: "Token " + key,
--             Accept: "application/json",
--           },
--           redirect: "error",
--           signal: AbortSignal.timeout(4500),
--         });
--         if (r.status === 200) return await r.json();
--         if (r.status < 500 || attempt === 2)
--           throw new Problem(
--             {
--               401: "Invalid HCP credentials",
--               403: "HCP permission denied",
--               404: "Record not found",
--               429: "Rate limited. Try again later.",
--             }[r.status] || "HCP unavailable",
--           );
--       } catch (e) {
--         if (e instanceof Problem) throw e;
--         if (e instanceof SyntaxError) throw new Problem("Unexpected response");
--         if (attempt === 2)
--           throw new Problem(
--             e.name === "TimeoutError" ? "Timeout" : "Network unavailable",
--           );
--       }
--       await new Promise((resolve) => setTimeout(resolve, 200 * 2 ** attempt));
--     }
--   };
--   const c = await get("/company");
--   ensure(validId(c?.id) && text(c.name).trim());
--   if (op === "company") return { id: c.id, name: c.name };
--   ensure(input.company === c.id, "Company changed. Sign in again.");
--   const owned = (x) =>
--     ensure(validId(x?.id) && (!x.company_id || x.company_id === c.id));
--   const summary = (x) => {
--     owned(x);
--     ensure(x.company_id === c.id);
--     if (x.customer) owned(x.customer);
--     return {
--       id: x.id,
--       number: text(x.estimate_number),
--       name: name(x.customer),
--       address: addr(x.address),
--       status: text(x.work_status),
--     };
--   };
--   const listForPage = (r, k, n) => {
--     ensure(
--       r?.page === n &&
--         Number.isSafeInteger(r.total_pages) &&
--         r.total_pages >= 0 &&
--         Array.isArray(r[k]),
--     );
--     return r[k];
--   };
--   const paging = { page, page_size: 10 };
--   const list = (r, k, map) => {
--     ensure(
--       r?.page === page &&
--         Number.isSafeInteger(r.total_pages) &&
--         r.total_pages >= 0 &&
--         Array.isArray(r[k]),
--     );
--     return { page, pages: r.total_pages, rows: r[k].map(map) };
--   };
--
--   if (op === "lookup") {
--     const kind = input.kind;
--     const estimates = kind === "estimates";
--     const field = estimates ? "estimate_number" : "invoice_number";
--     const results = [];
--     const seen = new Set();
--     let more = false;
--     for (let n = 1; n <= 3; n++) {
--       const r = await get("/" + kind, {
--         page: n,
--         page_size: 25,
--         sort_by: "created_at",
--         sort_direction: "desc",
--         ...(id ? { customer_id: id } : {}),
--       });
--       const batch = listForPage(r, kind, n);
--       for (const row of batch) {
--         if (text(row[field]).trim() !== input.number) continue;
--         if (id) ensure(row.customer?.id === id);
--         const s = summary(row);
--         if (seen.has(row.id)) continue;
--         seen.add(row.id);
--         results.push({ ...s, number: row[field] });
--       }
--       more = n < r.total_pages;
--       if (!more || results.length) break;
--     }
--     return { rows: results, more };
--   }
--   if (op === "customers")
--     return list(
--       await get("/customers", { ...paging, q: q.trim() }),
--       op,
--       (x) => {
--         owned(x);
--         return {
--           id: x.id,
--           name: name(x),
--           address: (x.addresses ?? []).map(addr).filter(Boolean).join(" · "),
--         };
--       },
--     );
--   if (op === "estimates")
--     return list(
--       await get("/estimates", { ...paging, customer_id: id }),
--       op,
--       (x) => {
--         ensure(x.customer?.id === id);
--         return summary(x);
--       },
--     );
--   const path = "/estimates/" + id;
--   const x = await get(path);
--   ensure(x?.id === id && Array.isArray(x.options));
--   const detail = {
--     ...summary(x),
--     options: x.options.map((o) => {
--       ensure(validId(o?.id));
--       return {
--         id: o.id,
--         name: text(o.name),
--         number: text(o.option_number),
--         status: text(o.approval_status) || text(o.status),
--       };
--     }),
--   };
--   if (op === "estimate") return detail;
--   ensure(
--     detail.options.some((o) => o.id === option),
--     "Option no longer available",
--   );
--   return list(
--     await get(path + "/options/" + option + "/line_items", paging),
--     "line_items",
--     (l) => {
--       ensure(text(l?.kind) && text(l.name));
--       return {
--         kind: l.kind,
--         name: l.name,
--         description: text(l.description),
--         quantity: Number.isFinite(l.quantity) ? l.quantity : null,
--       };
--     },
--   );
-- }
-- export async function handle(req, config, send = fetch) {
--   const headers = {
--     "Access-Control-Allow-Origin": "https://parts.invalid",
--     "Access-Control-Allow-Headers":
--       "authorization, apikey, x-client-info, content-type",
--     "Access-Control-Allow-Methods": "POST, OPTIONS",
--     "Cache-Control": "no-store",
--   };
--   const reply = (data, status = 200) =>
--     Response.json(data, { headers, status });
--   if (req.method === "OPTIONS") return reply({});
--   const token = req.headers.get("authorization") || "";
--   if (req.method !== "POST" || !/^Bearer [^ ]+$/i.test(token))
--     return reply({}, 401);
--   const started = Date.now(),
--     event = {
--       request: crypto.randomUUID(),
--       operation: "auth",
--       result: "Denied",
--     };
--   try {
--     const internal = async (path, post = false) => {
--       const r = await send(config.url + path, {
--         headers: {
--           apikey: config.pub,
--           Authorization: token,
--           "Content-Type": "application/json",
--         },
--         method: post ? "POST" : "GET",
--         body: post ? JSON.stringify({ p: { op: "read" } }) : undefined,
--         signal: AbortSignal.timeout(8000),
--         redirect: "error",
--       });
--       if (!r.ok) throw new Problem("Parts access denied");
--       return r.json();
--     };
--     const verify = async () => {
--       const u = await internal("/auth/v1/user");
--       ensure(
--         config.admin && u.id === config.admin && !u.is_anonymous,
--         "Administrator required",
--       );
--       ensure(
--         (await internal("/rest/v1/rpc/parts_live", true)).role === "admin",
--         "Administrator required",
--       );
--     };
--     await verify();
--     const body = await req.json();
--     ensure(
--       [
--         "company",
--         "customers",
--         "estimates",
--         "estimate",
--         "lines",
--         "lookup",
--       ].includes(body?.op),
--       "Invalid request",
--     );
--     event.operation = body.op;
--     const data = await read(body, config.key, send);
--     await verify();
--     event.result = "OK";
--     return reply(data);
--   } catch (e) {
--     event.result =
--       e instanceof Problem ? e.message : "Unable to load estimate data";
--     return reply({ error: event.result });
--   } finally {
--     console.info(JSON.stringify({ ...event, ms: Date.now() - started }));
--   }
-- }

-- parts-estimates/index.ts
-- import { adminId } from "./owner.ts";
-- import { handle } from "./handler.mjs";
-- Deno.serve((req: Request) =>
--   handle(req, {
--     admin: adminId,
--     url: Deno.env.get("SUPABASE_URL"),
--     pub: Deno.env.get("SUPABASE_ANON_KEY"),
--     key: Deno.env.get("PARTS_ESTIMATE_HCP_KEY"),
--   }),
-- );

-- parts-estimates/owner.ts
-- export const adminId = "<configured administrator UUID>"

-- parts-pilot/book.mjs
-- const validId=s=>typeof s==="string"&&/^[A-Za-z0-9_-]{1,150}$/.test(s)
-- const key=s=>String(s??"").trim().toUpperCase()
-- const path="/api/price_book/"
-- function check(ok,msg="Could not verify the entire Price Book. No changes made."){if(!ok)throw Object.assign(new Error(msg),{name:"BookError"})}
-- async function pages(get,kind,query=""){
--  const rows=[]
--  let total,count
--  for(let page=1;page<=100;page++){
--    const r=await get(path+kind+"?page="+page+"&page_size=100&sort_by=name&sort_direction=asc"+query)
--    check(Array.isArray(r?.data)&&Number(r.page)===page&&Number.isInteger(r.total_count)&&Number.isInteger(r.total_pages_count),"Incomplete catalog check 1")
--    if(page===1){total=r.total_pages_count;count=r.total_count}
--    check(total===r.total_pages_count&&count===r.total_count&&total<=100,"Incomplete catalog check 2")
--    rows.push(...r.data)
--    if(page>=total)break
--  }
--  check(rows.length===count && new Set(rows.map(x=>x.uuid)).size===count && rows.every(x=>validId(x.uuid)),"Incomplete catalog check 3 "+kind+" "+rows.length+"/"+count+" unique "+new Set(rows.map(x=>x.uuid)).size)
--  return rows
-- }
-- export const categoryRows=(get,id)=>pages(get,"materials","&material_category_uuid="+id)
-- export async function catalog(get,skus){
--  const cats=[],seen=new Set(),matches=skus.map(()=>[]),legacy=skus.map(()=>[])
--  let work=(await pages(get,"material_categories")).map(x=>({...x,label:x.name}))
--  let count=0
--  while(work.length){
--    const batch=work.splice(0,3)
--    await Promise.all(batch.map(async c=>{
--     check(validId(c.uuid)&&c.name&&!seen.has(c.uuid)&&seen.size<120,"Incomplete catalog check 4")
--     seen.add(c.uuid);cats.push({id:c.uuid,name:c.label})
--     const rows=await categoryRows(get,c.uuid)
--     count+=rows.length
--     for(const r of rows){
--      check(r.material_category_uuid===c.uuid,"Incomplete catalog check 5")
--      skus.forEach((s,i)=>{
--        if(key(r.part_number)===key(s))matches[i].push(r)
--        else if(!key(r.part_number)&&key(r.name).split(/[^A-Z0-9-]+/).includes(key(s)))legacy[i].push(r)
--      })
--     }
--     const kids=await pages(get,"material_categories","&parent_uuid="+c.uuid)
--     for(const kid of kids){check(kid.parent_uuid===c.uuid,"Unexpected subcategory");work.push({...kid,label:c.label+" / "+kid.name})}
--    }))
--  }
--  check(cats.length,"Create a material category in Housecall Pro first.")
--  cats.sort((a,b)=>a.name.localeCompare(b.name))
--  return {cats,count,found:matches.map((list,i)=>{
--     check(list.length<=1,"Multiple Price Book materials match "+skus[i]+". Resolve the duplicate numbers in Housecall Pro first.")
--     check(list.length||!legacy[i].length,"A possible match has "+skus[i]+" in its name. Set its Part Number in Housecall Pro before continuing.")
--     return list[0]||null
--  })}
-- }

-- parts-pilot/index.ts
-- import { adminId } from "./owner.ts";
-- import { pilot } from "./pilot.mjs";
-- Deno.serve((req: Request) =>
--   pilot(req, {
--     admin: adminId,
--     url: Deno.env.get("SUPABASE_URL"),
--     pub: Deno.env.get("SUPABASE_ANON_KEY"),
--     service: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
--     key: Deno.env.get("PARTS_ESTIMATE_HCP_KEY"),
--   }),
-- );

-- parts-pilot/owner.ts
-- export const adminId = "<configured administrator UUID>"

-- parts-pilot/pilot.mjs
-- import {catalog,categoryRows} from "./book.mjs";
-- class Stop extends Error {}
-- function requireThat(ok, msg = "Invalid request") {
--   if (!ok) throw new Stop(msg);
-- }
-- const id = (s) => typeof s === "string" && /^[a-zA-Z0-9_-]{1,150}$/.test(s);
-- const normalize = (s) => (typeof s === "string" ? s.trim().toLowerCase() : "");
-- function clean(s, max) {
--   requireThat(
--     typeof s === "string" &&
--       s.trim() &&
--       s.length <= max &&
--       [...s].every((c) => c.charCodeAt(0) >= 32 && c.charCodeAt(0) !== 127),
--     "Check part number and description",
--   );
--   return s.trim();
-- }
-- function cleanTitle(value,sku){
--  const raw=clean(value,140)
--  const s=sku.toUpperCase()
--  let name=raw
--  if(raw.toUpperCase().startsWith(s)&&/^[ ·:–-]/.test(raw.slice(s.length)))name=raw.slice(s.length).replace(/^[ ·:–-]+/,"")
--  requireThat(name&&name.toUpperCase()!==s,"Enter a part description separate from the number.")
--  return name
-- }
-- function unitOf(x){
--  const u=x.unit===undefined?'each':x.unit
--  requireThat(u==='each'||u==='foot','Choose each or per foot.')
--  return u
-- }
-- function bookUnit(x){
--  const unit=normalize(x.unit_of_measure)
--  if(['foot','feet','ft'].includes(unit))return 'foot'
--  if(['each','ea',''].includes(unit))return 'each'
--  return unit
-- }
-- function material(x) {
--   const sku = clean(x.sku, 64),
--     description = cleanTitle(x.description,sku);
--   requireThat(
--     typeof x.ahs === "boolean" && typeof x.taxable === "boolean",
--     "Choose taxability for each line",
--   );
--   requireThat(
--     (unitOf(x)==='foot'?Math.round(x.qty*100)/100===x.qty:Number.isInteger(x.qty)) && x.qty > 0 && x.qty <= 999,
--     "Check quantity",
--   );
--   for (const n of [x.unitCost, x.unitPrice])
--     requireThat(
--       Number.isSafeInteger(n) && n >= 0 && Number.isSafeInteger(n * Math.round(x.qty*100)),
--       "Check prices",
--     );
--   requireThat(
--     !x.ahs || (!x.unitPrice && !x.unitCost),
--     "AHS cost and price must be zero",
--   );
--   return {
--     name: (x.ahs ? "American Home Shield · " : "") + description,
--     description,
--     kind: "materials",
--     unit_cost: x.unitCost,
--     unit_price: x.unitPrice,
--     quantity: x.qty,
--     taxable: x.taxable,
--   };
-- }
-- const sig = (x) =>
--   JSON.stringify([
--     x.name,
--     x.description,
--     x.kind,
--     x.quantity,
--     x.unit_price,
--     x.unit_cost,
--     x.taxable,
--   ]);
-- async function digest(value) {
--   const bytes = await crypto.subtle.digest(
--     "SHA-256",
--     new TextEncoder().encode(JSON.stringify(value)),
--   );
--   return [...new Uint8Array(bytes)]
--     .map((x) => x.toString(16).padStart(2, "0"))
--     .join("");
-- }
-- export async function pilot(req, c, send = fetch) {
--   const headers = {
--     "Cache-Control": "no-store",
--     "Access-Control-Allow-Origin": "https://parts.invalid",
--     "Access-Control-Allow-Headers":
--       "authorization, apikey, x-client-info, content-type",
--     "Access-Control-Allow-Methods": "POST, OPTIONS",
--   };
--   const reply = (data, status = 200) =>
--     Response.json(data, { headers, status });
--   if (req.method === "OPTIONS") return reply({});
--   const auth = req.headers.get("Authorization") || "";
--   if (req.method !== "POST" || !/^Bearer [^ ]+$/i.test(auth))
--     return reply({}, 401);
--   const event = {
--     request: crypto.randomUUID(),
--     op: "check",
--     result: "blocked",
--     http: null,
--   };
--   const start = Date.now();
--   const gate = async (params,procedure="parts_pilot_gate") => {
--     const r = await send(c.url + "/rest/v1/rpc/"+procedure, {
--       method: "POST",
--       headers: {
--         apikey: c.service,
--         Authorization: "Bearer " + c.service,
--         "Content-Type": "application/json",
--       },
--       body: JSON.stringify({ p: { ...params, actor: c.admin } }),
--       signal: AbortSignal.timeout(6000),
--       redirect: "error",
--     });
--     requireThat(
--       r.ok,
--       "Submission lock unavailable. Do not retry a submission.",
--     );
--     return r.json();
--   };
--   let reserved = false,
--     ids = [],
--     ticket = null;
--   try {
--     requireThat(c.admin && c.key && c.pub && c.service, "Pilot unavailable");
--     const u = await send(c.url + "/auth/v1/user", {
--       headers: { apikey: c.pub, Authorization: auth },
--       signal: AbortSignal.timeout(6000),
--       redirect: "error",
--     });
--     requireThat(u.ok, "Sign in again");
--     const who = await u.json();
--     requireThat(
--       who.id === c.admin && !who.is_anonymous,
--       "Administrator required",
--     );
--     const body = await req.json();
--     if(["priceReview","priceSave"].includes(body.op))return reply(await bookAction(body,c,send,gate));
--     requireThat(
--       ["review", "submit"].includes(body.op) &&
--         body.kind === "estimates" &&
--         body.number === "1614" &&
--         id(body.id) &&
--         id(body.option) &&
--         id(body.company),
--       "Only estimate 1614 is enabled",
--     );
--     event.op = body.op;
--     if (body.op === "submit")
--       requireThat(
--         body.confirmed === true &&
--           typeof body.ticket === "string" &&
--           /^[a-f0-9-]{36}$/.test(body.ticket),
--         "Review and confirm first",
--       );
--     requireThat(
--       Array.isArray(body.items) &&
--         body.items.length > 0 &&
--         body.items.length <= 50,
--       "Check cart",
--     );
--     const lines = body.items.map(material);
--     for (const key of ["unit_price", "unit_cost"])
--       requireThat(
--         Number.isSafeInteger(
--           lines.reduce((s, l) => s + Math.round(Math.round(l.quantity*100)*l[key]/100), 0),
--         ),
--         "Check totals",
--       );
--     const base = "https://api.housecallpro.com";
--     const hcpHeaders = {
--       Authorization: "Token " + c.key,
--       Accept: "application/json",
--     };
--     const get = async (path) => {
--       const r = await send(base + path, {
--         method: "GET",
--         headers: hcpHeaders,
--         signal: AbortSignal.timeout(6500),
--         redirect: "error",
--       });
--       requireThat(r.status === 200, "Unable to verify Housecall Pro record");
--       return r.json();
--     };
--     const co = await get("/company");
--     requireThat(co.id === body.company, "Company mismatch");
--     const path = "/estimates/" + body.id;
--     const estimate = await get(path);
--     const customer = estimate.customer;
--     requireThat(
--       estimate.company_id === co.id &&
--         estimate.id === body.id &&
--         String(estimate.estimate_number) === "1614" &&
--         id(customer?.id) &&
--         (!customer.company_id || customer.company_id === co.id) &&
--         normalize(customer.first_name) === "<approved first name>" &&
--         normalize(customer.last_name) === "<approved surname>",
--       "This record is outside the authorized pilot",
--     );
--     const opt = estimate.options?.find((o) => o.id === body.option);
--     requireThat(
--       opt && normalize(opt.name) && opt.name === body.optionName,
--       "Check the option and select it again",
--     );
--     const open = ["open", "needs scheduling", "scheduled", "in progress"];
--     requireThat(
--       open.includes(normalize(opt.status)) &&
--         open.includes(normalize(estimate.work_status)) &&
--         !normalize(opt.approval_status) &&
--         !estimate.locked_at &&
--         !estimate.deleted_at &&
--         !estimate.canceled_at,
--       "Only open, undecided options are allowed",
--     );
--     const address = ["street", "street_line_2", "city", "state", "zip"]
--       .map((k) => estimate.address?.[k])
--       .filter(Boolean)
--       .join(", ");
--     const target = {
--       company: co.id,
--       estimate: estimate.id,
--       option: opt.id,
--       customer: customer.id,
--       address,
--       number: "1614",
--       name: opt.name,
--       optionNumber: String(opt.option_number ?? ""),
--       updated: estimate.updated_at,
--       status: opt.status,
--     };
--     const standard=body.items.filter(x=>!x.ahs)
--     let found=[]
--     try{if(standard.length)({found}=await catalog(get,standard.map(x=>x.sku)))}catch(e){throw new Stop(e.name==="BookError"?e.message:"Price Book lookup failed. Nothing submitted.")}
--     let catalogIndex=0
--     lines.forEach((line,i)=>{
--       if(body.items[i].ahs){
--         if(unitOf(body.items[i])==='foot')line.description+=' · per foot'
--         return
--       }
--       const entry=found[catalogIndex++],sku=body.items[i].sku.trim()
--       requireThat(entry,"No Price Book match for "+sku+". Reopen this part to choose its category.")
--       requireThat(bookUnit(entry)===unitOf(body.items[i]),"Unit mismatch for "+sku+". Review the Price Book unit before submitting.")
--       if(unitOf(body.items[i])==="foot")line.description+=" · per foot"
--       line.service_item_id=entry.uuid
--       line.service_item_type="pricebook_material"
--     })
--     const route = path + "/options/" + opt.id + "/line_items";
--     const snapshot = async () => {
--       const page = await get(route + "?page=1&page_size=50");
--       const rows = page.line_items;
--       requireThat(page.page === 1 && Array.isArray(rows) &&
--         rows.length === page.total_items && rows.length <= 50 &&
--         rows.every(l => id(l?.id)) && new Set(rows.map(l => l.id)).size === rows.length,
--         "Housecall Pro did not return a complete list of lines. No update sent.");
--       return rows;
--     };
--     const prior = await snapshot();
--     requireThat(prior.length || opt.total_amount === 0,
--       "This option has a balance but no verifiable lines. Check it in Housecall Pro.");
--     requireThat(!prior.length || body.preserve === true,
--       "This option already has lines. Open Live 1.9 to review them before adding parts.");
--     requireThat(prior.length + lines.length <= 50, "Too many lines for one verified update.");
--     // Existing items are addressed by their HCP IDs. Never invent defaults.
--     const {keep,original,existing,signature} = prepareLines(prior);
--     const lock = {number:"1614",
--       company: co.id, estimate: estimate.id, option: opt.id,
--       fingerprint: await digest([target, lines, original, opt.total_amount,body.items.map(x=>[x.sku,unitOf(x)])]),
--     };
--     if (body.op === "review") {
--       const r = await gate({ ...lock, op: "review" });
--       requireThat(
--         r.ok,
--         "Another submission is pending or unverified. Check estimate 1614 before continuing.",
--       );
--       event.result = "review";
--       return reply({ ticket: r.ticket, target, lines:lines.map((line,i)=>({...line,partNumber:body.items[i].sku,standalone:body.items[i].ahs})), existing });
--     }
--     ticket = body.ticket;
--     const r = await gate({ ...lock, op: "reserve", ticket });
--     requireThat(
--       r.ok,
--       "Already submitted, expired or changed. Check HCP first.",
--     );
--     reserved = true;
--     requireThat(signature(await snapshot()) === original);
--     const response = await send(base + route + "/bulk_update", {
--       method: "PUT",
--       headers: { ...hcpHeaders, "Content-Type": "application/json" },
--       body: JSON.stringify({ line_items: [...keep,...lines] }),
--       signal: AbortSignal.timeout(10000),
--       redirect: "error",
--     });
--     event.http = response.status;
--     requireThat(response.status === 200);
--     const previous = new Set(prior.map(l=>l.id));
--     // The bulk response can omit the new IDs. Compare against a new GET.
--     const after=await snapshot();
--     const added = after.filter(l=>!isTax(l) && !previous.has(l.id));
--     ids = added.map(l=>l.id);
--     requireThat(ids.length === lines.length && ids.every(id) && new Set(ids).size === ids.length);
--     const linkedSig=l=>JSON.stringify([sig({...l,quantity:Number(l.quantity)}),l.service_item_id])
--     const expected = JSON.stringify(lines.map(linkedSig).sort());
--     requireThat(JSON.stringify(added.map(linkedSig).sort()) === expected);
--
--     // Tax is a calculated result. Verify its presence, but allow a new
--     // amount and row ID. All non-tax lines must match exactly.
--     const taxes=after.filter(isTax);
--     const beforeTaxes=prior.filter(isTax);
--     const current=after.filter(l=>!isTax(l));
--     requireThat((!beforeTaxes.length || taxes.length===beforeTaxes.length) &&
--       taxes.every(l=>Number.isSafeInteger(l.amount)) &&
--       current.length === keep.length + lines.length &&
--       signature(current.filter(l=>previous.has(l.id))) === signature(prior.filter(l=>!isTax(l))) &&
--       JSON.stringify(current.filter(l=>ids.includes(l.id)).map(linkedSig).sort()) === expected);
--
--     requireThat(
--       (
--         await gate({
--           op: "finish",
--           state: "verified",
--           ticket,
--           ids,
--           status: event.http,
--         })
--       ).ok,
--     );
--     event.result = "verified";
--     return reply({ verified: true, ticket, count: ids.length });
--   } catch (e) {
--     if (reserved) {
--       event.result = "uncertain";
--       try {
--         await gate({
--           op: "finish",
--           state: "uncertain",
--           ticket,
--           ids,
--           status: event.http,
--         });
--       } catch {
--         /* Pending stays locked */
--       }
--       return reply({
--         error:
--           "Submission locked. Check estimate 1614 in Housecall Pro. Do not resend.",
--         locked: true,
--         ticket,
--       });
--     }
--     return reply({
--       error:
--         e instanceof Stop
--           ? e.message
--           : "Cannot verify the record or lock. Check HCP before retrying.",
--     });
--   } finally {
--     console.info(JSON.stringify({ ...event, ms: Date.now() - start }));
--   }
-- }
--
-- const isTax = line => normalize(line.kind) === "tax";
-- export function prepareLines(prior){
--     const editable = prior.filter(l=>!isTax(l));
--     const keep = editable.map((l,index) => {
--       const check = (ok,field) => requireThat(ok,
--         "Existing line " + (index + 1) + " has an unsupported " + field + ". No update sent.");
--       function numeric(raw,field,cents) {
--         const n = typeof raw === "string" && /^-?\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : raw;
--         check(cents ? Number.isSafeInteger(n) : Number.isFinite(n) && n > 0,field);
--         return n;
--       }
--       check(typeof l.name === "string" && l.name.trim(),"name");
--       const kind = normalize(l.kind).replace(/[_-]+/g, " ").replace(/ +/g," ");
--       const known = ["labor","materials","fixed discount","percent discount","fixed gratuity"];
--       const label = /^[A-Za-z _-]{1,40}$/.test(l.kind || "") ? l.kind : "missing or unrecognized";
--       requireThat(known.includes(kind), "Line " + (index+1) + " has an unsupported Housecall Pro type (" + label + "). No update sent.");
--       const item = {id:l.id,name:l.name,kind,
--         quantity:numeric(l.quantity,"quantity",false),
--         unit_price:numeric(l.unit_price,"unit price",true)};
--       if(l.description != null) {
--         check(typeof l.description === "string","description");
--         item.description=l.description;
--       }
--       if(l.unit_cost != null) item.unit_cost=numeric(l.unit_cost,"cost",true);
--       if(l.taxable != null) {
--         check(typeof l.taxable === "boolean","tax setting");
--         item.taxable=l.taxable;
--       }
--       // Existing lines retain their HCP line ID. Do not issue a price book
--       // reassignment for response-only reference types. Check the original
--       // link on review, immediately before writing and during readback.
--       if(l.service_item_id&&l.service_item_type==="Pricebook::Material"){
--         check(id(l.service_item_id),"service reference");
--         item.service_item_id=l.service_item_id;
--         item.service_item_type="pricebook_material";
--       }
--       if(l.service_item_id && ["market_place","organizational","pricebook_material"].includes(l.service_item_type)) {
--         check(id(l.service_item_id),"service reference");
--         item.service_item_id=l.service_item_id;
--         item.service_item_type=l.service_item_type;
--       }
--       return item;
--     });
--     const signature = rows => JSON.stringify(rows.map(l => [l.id,sig({...l,quantity:Number(l.quantity),kind:normalize(l.kind).replace(/[_-]+/g," ").replace(/ +/g," ")}),l.service_item_id,l.service_item_type,l.amount,l.unit_of_measure,l.order_index]));
--     const original = signature(prior);
--     const existing = keep.map(({name,quantity,unit_price,kind},i) => {
--       if(kind !== "percent discount") return {name,quantity,unit_price,kind};
--       // The installed client formats every preview price as currency.
--       // Show the current extended amount, never interpret a rate as cents.
--       const amount = editable[i].amount;
--       requireThat(Number.isSafeInteger(amount),"Line " + (i+1) + " is a percentage discount without a verified current amount. No update sent.");
--       return {name,quantity:1,unit_price:amount,kind:"percent discount · current amount only. Housecall Pro may recalculate this when parts are added."};
--     });
--
--     for (const row of prior.filter(isTax)) {
--       requireThat(Number.isSafeInteger(row.amount),"Cannot verify the current Housecall Pro tax amount. No update sent.");
--       existing.push({name:row.name || "Tax",quantity:1,unit_price:row.amount,
--         kind:"current tax · Housecall Pro calculates tax separately"});
--     }
--     return {keep,original,existing,signature};
-- }
--
-- async function bookAction(body,c,send,requestGate){
--  let started=false
--  try{
--   const sku=clean(body.sku,64).toUpperCase(),name=cleanTitle(body.name,sku)
--   const {price,cost}=body,unit=unitOf(body)
--   requireThat(body.ahs===false && [price,cost].every(n=>Number.isInteger(n)&&n>=0&&n<=2147483647)&&price+cost>0,"Enter standard prices. Warranty prices cannot change the Price Book.")
--   const root="https://api.housecallpro.com",headers={Authorization:"Token "+c.key,Accept:"application/json"}
--   const get=async path=>{
--    const r=await send(root+path,{method:"GET",headers,redirect:"error",signal:AbortSignal.timeout(9000)})
--    requireThat(r.ok,"Price Book lookup failed. Check account access and try later.")
--    return r.json()
--   }
--   const company=(await get("/company")).id
--   requireThat(id(company),"Company not verified")
--   const {cats,found:[old]}=await catalog(get,[sku])
--   const category=old?cats.find(k=>k.id===old.material_category_uuid):null
--   requireThat(!old||category,"Cannot verify the existing category.")
--   const current=old?{unit:old.unit_of_measure||"Unspecified",id:old.uuid,name:old.name,category:category.name,price:old.price,cost:old.cost}:null
--   if(old&&body.unit===undefined&&bookUnit(old)!=="each")throw new Stop("Update Parts to review the unit first.")
--   const changes={cost,price}
--   if(old&&bookUnit(old)!==unit)changes.unit_of_measure=unit
--   const data=old?changes:{name,description:name,part_number:sku,unit_of_measure:unit,...changes}
--   const fingerprint=await digest([company,sku,name,current,old?.updated_at,cats,changes,unit])
--   const gate=(op)=>requestGate({op,sku,company,fingerprint,ticket:body.ticket},"parts_price_gate")
--   if(body.op==="priceReview"){
--     if(old&&old.price===price&&old.cost===cost&&bookUnit(old)===unit)return {same:true,current}
--     const r=await gate("review")
--     requireThat(r.ok,"Previous save unverified. Check the Price Book before continuing.")
--     return {ticket:r.ticket,current,newName:name,cats:old?[]:cats}
--   }
--   requireThat(body.confirmed===true&&typeof body.ticket==="string"&&body.ticket.length===36,"Review before saving.")
--   const cat=old?category.id:body.category
--   requireThat(cats.some(k=>k.id===cat),"Choose a category.")
--   requireThat((await gate("reserve")).ok,"Price Book changed or review expired. Review again.")
--   started=true
--   if(!old)data.material_category_uuid=cat
--   const url=root+"/api/price_book/materials"+(old?"/"+old.uuid:"?material_category_uuid="+encodeURIComponent(cat))
--   const result=await send(url,{method:old?"PUT":"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify(data),redirect:"error",signal:AbortSignal.timeout(12000)})
--   requireThat(result.ok)
--   const saved=await result.json()
--   requireThat(id(saved.uuid)&&(!old||saved.uuid===old.uuid))
--   const rows=(await categoryRows(get,cat)).filter(x=>normalize(x.part_number)===normalize(sku))
--   requireThat(rows.length===1&&rows[0].uuid===saved.uuid&&rows[0].name===(old?.name??name)&&rows[0].price===price&&rows[0].cost===cost&&bookUnit(rows[0])===unit)
--   requireThat((await gate("finish")).ok)
--   return {verified:true,created:!old}
--  }catch(e){
--   return {error:started?"Save not verified. Check Housecall Pro before retrying. Further saves for this part are locked.":e instanceof Stop||e.name==="BookError"?e.message:"Cannot verify the Price Book. Nothing saved."}
--  }
-- }

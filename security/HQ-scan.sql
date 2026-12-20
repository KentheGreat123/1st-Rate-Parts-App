-- Apply after HQ-phase4.sql. No pre-existing count or history is rewritten.
begin;
alter table parts_hq.stock add column if not exists bin_key uuid default gen_random_uuid();
create unique index if not exists scan_bin_key on parts_hq.stock(bin_key);
create table if not exists parts_hq.scan_jobs(
 id uuid primary key default gen_random_uuid(), tech uuid not null references parts_hq.members(uid),
 van text not null, job text not null, assigned_by uuid not null, closed timestamptz,
 check(length(job) between 1 and 64 and length(van) between 1 and 60)
);
create unique index if not exists scan_active_job on parts_hq.scan_jobs(tech,job) where closed is null;
create table if not exists parts_hq.scan_events(
 request uuid primary key, assignment uuid not null references parts_hq.scan_jobs(id),
 actor uuid not null, sku text not null, location text not null, deducted boolean not null,
 bin_key uuid, reviewed_by uuid, reviewed_at timestamptz, review_note text, symptom text not null, model text, stamp timestamptz not null default clock_timestamp(),
 undone timestamptz, undone_by uuid, reason text,
 check((undone is null)=(undone_by is null))
);
create index if not exists scan_log_time on parts_hq.scan_events(stamp desc);
create index if not exists scan_log_job on parts_hq.scan_events(assignment);
alter table parts_hq.scan_jobs enable row level security;
alter table parts_hq.scan_events enable row level security;
alter table parts_hq.stock enable row level security;
revoke all on parts_hq.scan_jobs,parts_hq.scan_events,parts_hq.stock,parts_hq.moves,parts_hq.part_uses from public,anon,authenticated;

-- Default deny. Only the RPC owner accesses private tables. Identity always comes from Auth.
create or replace function public.parts_scan_v1(p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); r text; action text:=p->>'op'; staff boolean;
 t uuid; v text; num text; k text:=upper(trim(p->>'sku')); rid uuid:=(p->>'request')::uuid;
 jobrow parts_hq.scan_jobs%rowtype; ev parts_hq.scan_events%rowtype;
 item parts_hq.stock%rowtype; changed boolean; balance_now integer;
 symptom_text text:=trim(p->>'symptom'); model_text text:=nullif(upper(trim(p->>'model')),'');
 why text:=trim(p->>'reason'); loc text;
begin
 select access into r from parts_hq.members where uid=u for share;
 if coalesce(r,'') not in ('admin','office','technician') then raise exception 'Staff access required'; end if;
 staff:=r in ('office','admin');
 if action='list' then
  return jsonb_build_object(
   'people',case when staff then (select coalesce(jsonb_agg(jsonb_build_object('uid',uid,'name',first_name) order by first_name),'[]') from parts_hq.members where access='technician') else '[]' end,
   'jobs',(select coalesce(jsonb_agg(j order by job),'[]') from parts_hq.scan_jobs j where closed is null and (staff or tech=u)),
   'events',(select coalesce(jsonb_agg(x order by x.stamp desc),'[]') from (
    select e.request,e.assignment,e.sku,e.location,e.deducted,e.reviewed_at,e.stamp,j.job,j.van,m.first_name,
     (clock_timestamp()<e.stamp+interval '10 minutes' or staff) as correctable
    from parts_hq.scan_events e join parts_hq.scan_jobs j on e.assignment=j.id join parts_hq.members m on m.uid=j.tech
    where e.undone is null and (staff or j.tech=u)
     and (e.stamp>clock_timestamp()-interval '24 hours' or (staff and not e.deducted and e.reviewed_at is null)
      or (staff and j.job=upper(trim(p->>'job'))))
   ) x));
 elsif action='assign' and staff then
  t:=(p->>'tech')::uuid; v:=upper(trim(p->>'van')); num:=upper(trim(p->>'job'));
  perform 1 from parts_hq.members where uid=t and access='technician' for update;
  if not found then raise exception 'Choose an active technician'; end if;
  if num is null or num !~ '^[A-Z0-9_-]{1,64}$' or v is null or v ~ '(WAREHOUSE|SHOP|OFFICE|DEPOT|STOREROOM)'
    or p->>'vehicle' is distinct from 'true'
    or not exists(select from parts_hq.stock where split_part(location,' · ',1)=v)
    then raise exception 'Choose a van and enter a job number'; end if;
  if exists(select from parts_hq.scan_jobs where tech=t and closed is null and van<>v)
    then raise exception 'Close existing assignments before switching vans'; end if;
  insert into parts_hq.scan_jobs(tech,van,job,assigned_by) values(t,v,num,u);
  return '{"ok":true}';
 elsif action='review' and staff then
  if coalesce(length(why),0) not between 1 and 160 or why !~ '[^[:space:]]' then raise exception 'Enter a review reason'; end if;
  update parts_hq.scan_events set reviewed_by=u,reviewed_at=clock_timestamp(),review_note=why
    where request=rid and not deducted and undone is null and reviewed_at is null;
  if not found then raise exception 'Refresh mismatches'; end if;
  return '{"ok":true}';
 elsif action='close' and staff then
  update parts_hq.scan_jobs set closed=clock_timestamp() where id=(p->>'assignment')::uuid and closed is null;
  if not found then raise exception 'Assignment already closed'; end if;
  return '{"ok":true}';
 end if;
 if action is null or action not in ('scan','undo') or rid is null or p ?| array['van','location','tech','qty','delta','actor']
    then raise exception 'Use a single scan on an assigned job'; end if;
 -- Serialize retries even if two requests arrive before the first insert commits.
 perform pg_advisory_xact_lock(hashtextextended(rid::text,0));
 select * into jobrow from parts_hq.scan_jobs where id=(p->>'assignment')::uuid for share;
 if not found or (not staff and jobrow.tech<>u) then raise exception 'Job not assigned to you'; end if;
 select * into ev from parts_hq.scan_events where request=rid for update;
 if p->>'owner' is distinct from u::text then raise exception 'Account changed'; end if;
 if action='scan' then
  if staff then raise exception 'Technician required'; end if;
  if ev.request is not null then
   if (ev.actor,ev.assignment,ev.sku,ev.symptom,ev.model) is distinct from (u,jobrow.id,k,symptom_text,model_text)
     then raise exception 'Scan ID already used'; end if;
   return jsonb_build_object('ok',true,'mismatch',not ev.deducted,'undone',ev.undone is not null);
  end if;
  if jobrow.closed is not null then raise exception 'Assignment closed. Contact the office'; end if;
  if coalesce(length(k),0) not between 1 and 64 or coalesce(length(symptom_text),0) not between 1 and 120
   or length(model_text)>64 then raise exception 'Check barcode, symptom and model'; end if;
  select * into item from parts_hq.stock where sku=k and split_part(location,' · ',1)=jobrow.van
   order by (qty>0) desc,location limit 1 for update;
  changed:=coalesce(item.qty>0,false);
  loc:=coalesce(item.location,jobrow.van);
  if changed then
   update parts_hq.stock set qty=qty-1,version=version+1 where sku=k and location=loc and qty>0 returning qty into strict balance_now;
  end if;
  insert into parts_hq.part_catalog(sku,description) values(k,coalesce(item.description,k)) on conflict(sku) do nothing;
  insert into parts_hq.part_uses(request,actor,job_id,job_number,sku,description,symptom,qty,unit,ahs,model,outcome)
   values(rid,u,'hq:'||jobrow.job,jobrow.job,k,coalesce(item.description,k),symptom_text,1,'each',false,model_text,'unknown');
  insert into parts_hq.scan_events(request,assignment,actor,sku,location,deducted,symptom,model,bin_key)
   values(rid,jobrow.id,u,k,loc,changed,symptom_text,model_text,item.bin_key);
  if changed then
   insert into parts_hq.moves(request,actor,sku,location,delta,balance,note)
   values(rid,u,k,loc,-1,balance_now,'Scan on job '||jobrow.job);
  end if;
 else
  if ev.assignment is distinct from jobrow.id then raise exception 'Scan not found on this job'; end if;
  if ev.undone is not null then return '{"ok":true,"undone":true}'; end if;
  if not staff and clock_timestamp()>=ev.stamp+interval '10 minutes' then raise exception 'Undo expired. Ask the office'; end if;
  if staff and (coalesce(length(why),0) not between 1 and 160 or why !~ '[^[:space:]]') then raise exception 'Enter a correction reason'; end if;
  if ev.deducted then
   update parts_hq.stock set qty=qty+1,version=version+1 where sku=ev.sku and bin_key=ev.bin_key returning qty,location into balance_now,loc;
   if not found then raise exception 'Original bin missing. Contact the office'; end if;
   insert into parts_hq.moves(request,actor,sku,location,delta,balance,note)
   values(gen_random_uuid(),u,ev.sku,loc,1,balance_now,case when staff then why else 'Undo scan on job '||jobrow.job end);
  end if;
  delete from parts_hq.part_uses where request=rid and actor=jobrow.tech and job_id='hq:'||jobrow.job;
  if not found then raise exception 'Job history changed. Contact the office'; end if;
  update parts_hq.scan_events set undone=clock_timestamp(),undone_by=u,reason=case when staff then why else 'Wrong scan' end where request=rid;
 end if;
 insert into public.parts_signal as sig(uid) select uid from parts_hq.members where access<>'disabled' order by uid on conflict(uid) do update set rev=sig.rev+1;
 return jsonb_build_object('ok',true,'mismatch',not changed,'undone',action='undo');
end $$;
revoke all on function public.parts_scan_v1(jsonb) from public,anon,authenticated;
grant execute on function public.parts_scan_v1(jsonb) to authenticated;

CREATE OR REPLACE FUNCTION public.parts_csv_v1(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 rowdata jsonb; n integer; role_name text;
begin
 if jsonb_typeof(p) is distinct from 'array' then raise exception 'Expected rows'; end if;
 n:=jsonb_array_length(p);
 if n not between 1 and 2000 then raise exception 'Use 1 to 2000 rows'; end if;
 role_name:=public.parts_live('{"op":"read"}'::jsonb)->>'role';
 if coalesce(role_name,'') not in ('admin','office') then raise exception 'Office or administrator required'; end if;
 if exists(select 1 from jsonb_array_elements(p) t(x) group by upper(trim(x->>'sku')),upper(trim(x->>'location')) having count(*)>1) then raise exception 'Duplicate part and location'; end if;
 for rowdata in select x from jsonb_array_elements(p) t(x) order by x->>'sku',x->>'location' loop
   if jsonb_typeof(rowdata) is distinct from 'object' then raise exception 'Invalid row'; end if;
   perform public.parts_live(rowdata || jsonb_build_object('op','change','note',rowdata->>'reason'));
 end loop;
 return jsonb_build_object('ok',true,'count',n);
end $function$;
REVOKE ALL ON FUNCTION public.parts_csv_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_csv_v1(jsonb) TO authenticated;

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
 (jsonb_build_object('location',a,'delta',-n,'version',src->'version','description',src->>'description','note',p->>'reason')),
 (jsonb_build_object('location',b,'delta',n,'version',coalesce((dst->>'version')::integer,0),'description',coalesce(dst->>'description',src->>'description'),'note',p->>'reason'))
 ) s(x) order by x->>'location' loop
  result:=public.parts_live(change||jsonb_build_object('op','change','sku',k,'request',gen_random_uuid()));
  if result->>'ok' is distinct from 'true' then raise exception 'Transfer failed.';end if;
 end loop;
 return jsonb_build_object('ok',true);
end $function$;
REVOKE ALL ON FUNCTION public.parts_transfer_v1(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_transfer_v1(jsonb) TO authenticated;

-- Reject blank reasons even when clients bypass all input validation.
create or replace function parts_hq.scan_note_check() returns trigger language plpgsql set search_path='' as $$
begin
 if new.note is null or new.note !~ '[^[:space:]]' then raise exception 'Enter an inventory reason'; end if;
 return new;
end $$;
revoke all on function parts_hq.scan_note_check() from public,anon,authenticated;
drop trigger if exists scan_note on parts_hq.moves;
create trigger scan_note before insert on parts_hq.moves for each row execute function parts_hq.scan_note_check();
-- Invalidate stale dispatches if a location is moved to another vehicle or a technician loses access.
create or replace function parts_hq.scan_retire() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_table_name='members' then
  if new.access is distinct from 'technician' then update parts_hq.scan_jobs set closed=clock_timestamp() where tech=old.uid and closed is null; end if;
 elsif split_part(old.location,' · ',1)<>split_part(new.location,' · ',1) then
  update parts_hq.scan_jobs set closed=clock_timestamp() where van=split_part(old.location,' · ',1) and closed is null;
 end if;
 return new;
end $$;
revoke all on function parts_hq.scan_retire() from public,anon,authenticated;
drop trigger if exists retire_scan_tech on parts_hq.members;
create trigger retire_scan_tech after update of access on parts_hq.members for each row execute function parts_hq.scan_retire();
drop trigger if exists retire_scan_van on parts_hq.stock;
create trigger retire_scan_van after update of location on parts_hq.stock for each row execute function parts_hq.scan_retire();
commit;

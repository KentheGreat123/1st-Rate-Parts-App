-- Apply on the existing HQ schema after the previous phases.
BEGIN;
CREATE OR REPLACE FUNCTION public.hq_invitation_valid() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT FROM auth.users a JOIN parts_hq.pending_staff s ON s.email=lower(a.email)
 JOIN parts_hq.members m ON m.uid=s.creator AND m.access='admin'
 WHERE a.id=auth.uid() AND a.deleted_at IS NULL AND a.email_confirmed_at IS NOT NULL
 AND NOT coalesce(a.is_anonymous,false) AND s.expires>now() AND NOT EXISTS(
 SELECT FROM parts_hq.members x WHERE x.uid=a.id))
$$;
CREATE OR REPLACE FUNCTION parts_hq.cap_invite() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN NEW.expires:=least(NEW.expires,now()+interval '24 hours');RETURN NEW;END $$;
DROP TRIGGER IF EXISTS cap_invite ON parts_hq.pending_staff;
CREATE TRIGGER cap_invite BEFORE INSERT ON parts_hq.pending_staff FOR EACH ROW EXECUTE FUNCTION parts_hq.cap_invite();

CREATE TABLE IF NOT EXISTS parts_hq.push_devices(
 device uuid PRIMARY KEY, uid uuid NOT NULL, token text UNIQUE NOT NULL CHECK(length(token) BETWEEN 20 AND 4096),
 refreshed timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS parts_hq.push_events(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,device uuid REFERENCES parts_hq.push_devices ON DELETE CASCADE,
 uid uuid NOT NULL, kind text NOT NULL CHECK(kind IN ('low','chat','assignment','tool')),
 event_key text NOT NULL, created timestamptz DEFAULT now(), available timestamptz DEFAULT now(),
 attempts int DEFAULT 0, lease uuid, sent timestamptz, UNIQUE(device,kind,event_key)
);
ALTER TABLE parts_hq.push_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE parts_hq.push_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON parts_hq.push_devices,parts_hq.push_events FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.hq_device(device_id uuid,registration text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE who uuid:=auth.uid();
BEGIN
 IF who IS NULL THEN RAISE EXCEPTION 'Sign in first';END IF;
 IF registration IS NULL THEN
  DELETE FROM parts_hq.push_devices WHERE device=device_id AND uid=who;
  RETURN true;
 END IF;
 IF NOT EXISTS(SELECT FROM parts_hq.members WHERE uid=who AND access IN ('admin','office','technician','viewer')) THEN RAISE EXCEPTION 'Inactive account';END IF;
 DELETE FROM parts_hq.push_devices WHERE (device=device_id AND uid<>who) OR (token=registration AND device<>device_id);
 INSERT INTO parts_hq.push_devices VALUES(device_id,who,registration,now())
 ON CONFLICT(device) DO UPDATE SET token=excluded.token,refreshed=now() WHERE parts_hq.push_devices.uid=who;
 RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION public.hq_assignees() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',uid,'name',parts_hq.given(email)) ORDER BY parts_hq.given(email),uid),'[]')
 FROM parts_hq.members JOIN auth.users ON id=uid
 WHERE access IN ('admin','office','technician') AND deleted_at IS NULL AND
 EXISTS(SELECT FROM parts_hq.members WHERE uid=auth.uid() AND access IN ('admin','office','technician'))
$$;
-- Make assigned tasks visible to their recipient. Only their own assigned tasks get completion rights.
DO $migration$
DECLARE src text:=pg_get_functiondef('public.parts_hq_v1(jsonb)'::regprocedure);
BEGIN
 IF position('details->>''assignee''' IN src)=0 THEN
  IF position('(mgr or actor=u)' IN src)=0 OR position('item.actor=u and item.kind' IN src)=0 THEN
   RAISE EXCEPTION 'Review changed work board definition';
  END IF;
  src:=replace(src,'(mgr or actor=u)','(mgr or actor=u or (kind=''Task'' and details->>''assignee''=u::text and r=''technician''))');
  src:=replace(src,'item.actor=u and item.kind','(item.actor=u or item.details->>''assignee''=u::text) and item.kind');
  EXECUTE src;
 END IF;
END $migration$;

CREATE OR REPLACE FUNCTION parts_hq.push_ok(who uuid,category text) RETURNS boolean
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT FROM parts_hq.members m JOIN parts_hq.preferences p USING(uid)
 WHERE m.uid=who AND m.access IN ('admin','office','technician','viewer')
 AND p.settings->>'push'='true' AND coalesce(p.settings->>('push_'||category),'true')='true'
 AND NOT EXISTS(SELECT FROM parts_hq.rules WHERE settings->>'notify'='false')
 AND (category<>'low' OR NOT EXISTS(SELECT FROM parts_hq.controls WHERE prefs->>'low'='false')))
$$;
CREATE OR REPLACE FUNCTION parts_hq.queue_push() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE category text; target uuid; skip_user uuid; van text; key text:=gen_random_uuid()::text;
BEGIN
 IF TG_TABLE_NAME='stock' THEN
  IF NOT coalesce(NEW.minimum>0 AND NEW.qty<NEW.minimum,false) THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.qty<OLD.minimum AND OLD.location=NEW.location THEN RETURN NEW; END IF;
  category:='low';van:=split_part(NEW.location,' · ',1);
  key:=txid_current()::text||':'||van;
 ELSIF TG_TABLE_NAME='team_chat' THEN category:='chat';skip_user:=NEW.sender;
 ELSIF TG_TABLE_NAME='mail' THEN category:='chat';target:=NEW.recipient;skip_user:=NEW.sender;
 ELSIF TG_TABLE_NAME='board' THEN
  IF NEW.kind<>'Task' OR nullif(NEW.details->>'assignee','') IS NULL THEN RETURN NEW;END IF;
  IF TG_OP='UPDATE' AND OLD.details->>'assignee'=NEW.details->>'assignee' THEN RETURN NEW; END IF;
  category:='assignment';target:=(NEW.details->>'assignee')::uuid;
  IF NOT EXISTS(SELECT FROM parts_hq.members WHERE uid=target AND access IN ('admin','office','technician')) THEN RAISE EXCEPTION 'Choose an active assignee';END IF;
 ELSE RETURN NEW;END IF;
 INSERT INTO parts_hq.push_events(device,uid,kind,event_key)
 SELECT d.device,d.uid,category,key FROM parts_hq.push_devices d
 JOIN parts_hq.members m ON m.uid=d.uid JOIN parts_hq.preferences p ON p.uid=d.uid
 WHERE (target IS NULL OR d.uid=target) AND d.uid IS DISTINCT FROM skip_user
 AND (TG_TABLE_NAME<>'team_chat' OR m.access<>'viewer') AND parts_hq.push_ok(d.uid,category)
 AND (van IS NULL OR CASE WHEN m.access='admin' THEN
   NOT (p.settings?'watch') OR (p.settings->'watch')?van
   ELSE coalesce(p.settings->>'van','') IN ('',van) END)
 ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS hq_low ON parts_hq.stock;
CREATE TRIGGER hq_low AFTER INSERT OR UPDATE OF qty,minimum ON parts_hq.stock FOR EACH ROW EXECUTE FUNCTION parts_hq.queue_push();
DROP TRIGGER IF EXISTS hq_assignment ON parts_hq.board;
CREATE TRIGGER hq_assignment AFTER INSERT OR UPDATE OF details ON parts_hq.board FOR EACH ROW EXECUTE FUNCTION parts_hq.queue_push();
DROP TRIGGER IF EXISTS hq_team ON parts_hq.team_chat;
CREATE TRIGGER hq_team AFTER INSERT ON parts_hq.team_chat FOR EACH ROW EXECUTE FUNCTION parts_hq.queue_push();
DROP TRIGGER IF EXISTS hq_private ON parts_hq.mail;
CREATE TRIGGER hq_private AFTER INSERT ON parts_hq.mail FOR EACH ROW EXECUTE FUNCTION parts_hq.queue_push();

CREATE OR REPLACE FUNCTION public.hq_push_batch() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb; localday date:=(now() AT TIME ZONE 'America/Chicago')::date;
BEGIN
 DELETE FROM parts_hq.push_events WHERE created<now()-interval '7 days';
 INSERT INTO parts_hq.push_events(device,uid,kind,event_key)
 SELECT d.device,d.uid,'tool',t.tag||':'||t.due::text FROM parts_hq.tools t JOIN parts_hq.push_devices d ON t.holder=d.uid
 WHERE t.due=localday AND parts_hq.push_ok(d.uid,'tool')
 AND (now() AT TIME ZONE 'America/Chicago')::time>=time '08:00' ON CONFLICT DO NOTHING;
 WITH pending AS (
  SELECT e.id FROM parts_hq.push_events e JOIN parts_hq.push_devices d ON d.device=e.device AND d.uid=e.uid
  WHERE e.sent IS NULL AND e.attempts<5 AND e.available<=now() AND e.created>now()-interval '24 hours'
  AND parts_hq.push_ok(e.uid,e.kind)
  AND (e.kind<>'tool' OR EXISTS(SELECT FROM parts_hq.tools t WHERE t.holder=e.uid AND t.due=localday AND t.tag||':'||t.due::text=e.event_key))
  ORDER BY e.id LIMIT 40 FOR UPDATE OF e SKIP LOCKED
 ), claimed AS (
  UPDATE parts_hq.push_events e SET lease=gen_random_uuid(),attempts=attempts+1,available=now()+interval '2 minutes'
  FROM pending WHERE pending.id=e.id RETURNING e.*
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('lease',c.lease,'uid',c.uid,'kind',c.kind,'token',d.token)),'[]') INTO result
 FROM claimed c JOIN parts_hq.push_devices d ON d.device=c.device AND d.uid=c.uid;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.hq_push_ack(receipts jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE item jsonb;
BEGIN
 FOR item IN SELECT value FROM jsonb_array_elements(receipts) LOOP
  IF item->>'status'='gone' THEN
   DELETE FROM parts_hq.push_devices d USING parts_hq.push_events e WHERE e.device=d.device AND e.lease=(item->>'lease')::uuid AND d.token=item->>'token';
  ELSIF item->>'status'='sent' THEN
   UPDATE parts_hq.push_events SET sent=now() WHERE lease=(item->>'lease')::uuid;
  END IF;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION parts_hq.push_ok(uuid,text),parts_hq.queue_push(),parts_hq.cap_invite() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.hq_invitation_valid(),public.hq_device(uuid,text),public.hq_assignees() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hq_invitation_valid(),public.hq_device(uuid,text),public.hq_assignees() TO authenticated;
REVOKE ALL ON FUNCTION public.hq_push_batch(),public.hq_push_ack(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.hq_push_batch(),public.hq_push_ack(jsonb) TO service_role;
COMMIT;

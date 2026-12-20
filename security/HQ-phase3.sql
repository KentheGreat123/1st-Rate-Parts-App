-- Run after HQ-phase1.sql on the existing HQ schema. Old receipts remain intact.
BEGIN;
CREATE TABLE IF NOT EXISTS parts_hq.estimate_attempts (
 ticket uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 actor uuid NOT NULL, company text NOT NULL, estimate text NOT NULL, number text NOT NULL,
 option_id text NOT NULL, fingerprint text NOT NULL,
 state text NOT NULL CHECK(state IN ('review','pending','verified','uncertain','superseded')),
 reviewed_at timestamptz NOT NULL DEFAULT clock_timestamp(), started_at timestamptz,
 finished_at timestamptz, external_ids jsonb, http_status int
);
CREATE UNIQUE INDEX IF NOT EXISTS estimate_one_open ON parts_hq.estimate_attempts(company,estimate)
 WHERE state IN ('review','pending','uncertain');
ALTER TABLE parts_hq.estimate_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON parts_hq.estimate_attempts FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.parts_pilot_gate(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $gate$
DECLARE
 u uuid:=(p->>'actor')::uuid; op text:=p->>'op'; t uuid:=(p->>'ticket')::uuid;
 c text:=p->>'company'; e text:=p->>'estimate'; n text:=p->>'number'; result uuid;
BEGIN
 IF op IN ('review','reserve') THEN
   PERFORM 1 FROM parts_hq.members WHERE uid=u AND access='admin' FOR SHARE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Administrator required'; END IF;
   IF coalesce(n,'') !~ '^[a-zA-Z0-9_-]{1,50}$' OR coalesce(c,'')='' OR coalesce(e,'')=''
     OR coalesce(p->>'option','')='' OR coalesce(p->>'fingerprint','')='' THEN
     RETURN '{"ok":false}';
   END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended(c||'/'||e,0));
   IF EXISTS(SELECT FROM parts_hq.material_pilot WHERE company=c AND estimate=e AND state IN ('pending','uncertain')) THEN
     RETURN '{"ok":false}';
   END IF;
 END IF;
 IF op='review' THEN
   IF EXISTS(SELECT FROM parts_hq.estimate_attempts WHERE company=c AND estimate=e AND state IN ('pending','uncertain')) THEN
     RETURN '{"ok":false}';
   END IF;
   UPDATE parts_hq.estimate_attempts SET state='superseded' WHERE company=c AND estimate=e AND state='review';
   INSERT INTO parts_hq.estimate_attempts(actor,company,estimate,number,option_id,fingerprint,state)
     VALUES(u,c,e,n,p->>'option',p->>'fingerprint','review') RETURNING ticket INTO result;
 ELSIF op='reserve' THEN
   UPDATE parts_hq.estimate_attempts SET state='pending',started_at=clock_timestamp()
   WHERE ticket=t AND actor=u AND company=c AND estimate=e AND number=n AND option_id=p->>'option'
     AND fingerprint=p->>'fingerprint' AND state='review' AND reviewed_at>clock_timestamp()-interval '5 minutes'
   RETURNING ticket INTO result;
 ELSIF op='finish' AND p->>'state' IN ('verified','uncertain') THEN
   UPDATE parts_hq.estimate_attempts SET state=p->>'state',finished_at=clock_timestamp(),external_ids=p->'ids',http_status=(p->>'status')::int
   WHERE actor=u AND ticket=t AND state='pending' RETURNING ticket INTO result;
 END IF;
 RETURN jsonb_build_object('ok',result IS NOT NULL,'ticket',result);
END $gate$;
REVOKE ALL ON FUNCTION public.parts_pilot_gate(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.parts_pilot_gate(jsonb) TO service_role;

-- Private PDF objects are immutable to app users. Only published paths are readable.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('hq-service-manuals','hq-service-manuals',false,25000000,ARRAY['application/pdf'])
ON CONFLICT(id) DO NOTHING;
DO $$ BEGIN
 IF NOT EXISTS(SELECT FROM storage.buckets WHERE id='hq-service-manuals' AND NOT public AND file_size_limit=25000000 AND allowed_mime_types=ARRAY['application/pdf']) THEN
 RAISE EXCEPTION 'Check manual bucket configuration'; END IF;
END $$;
CREATE TABLE IF NOT EXISTS parts_hq.manuals (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),brand text NOT NULL, model text NOT NULL,title text NOT NULL,
 object_path text UNIQUE, link text, creator uuid NOT NULL, created timestamptz DEFAULT now(),
 CHECK(num_nonnulls(object_path,link)=1),
 CHECK(length(brand) BETWEEN 1 AND 60 AND length(title) BETWEEN 1 AND 120 AND length(model) BETWEEN 1 AND 64),
 CHECK(link IS NULL OR (length(link)<=1500 AND link ~ '^https://[a-zA-Z0-9.-]+/[^[:space:]?#]+$'))
);
CREATE INDEX IF NOT EXISTS manual_model_idx ON parts_hq.manuals(model);
ALTER TABLE parts_hq.manuals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON parts_hq.manuals FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.hq_manual_access(path text,writing boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT FROM parts_hq.members WHERE uid=auth.uid() AND
 CASE WHEN writing THEN access='admin' AND path ~ '^[a-f0-9-]{36}[.]pdf$'
 ELSE access IN ('admin','office','technician','viewer') AND EXISTS(SELECT FROM parts_hq.manuals WHERE object_path=path) END)
$$;
REVOKE ALL ON FUNCTION public.hq_manual_access(text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.hq_manual_access(text,boolean) TO authenticated;
DROP POLICY IF EXISTS hq_pdf_upload ON storage.objects;
DROP POLICY IF EXISTS hq_pdf_read ON storage.objects;
CREATE POLICY hq_pdf_upload ON storage.objects FOR INSERT TO authenticated
 WITH CHECK(bucket_id='hq-service-manuals' AND public.hq_manual_access(name,true));
CREATE POLICY hq_pdf_read ON storage.objects FOR SELECT TO authenticated
 USING(bucket_id='hq-service-manuals' AND public.hq_manual_access(name,false));

CREATE OR REPLACE FUNCTION public.hq_manuals(p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 who uuid:=auth.uid(); r text; m text:=upper(regexp_replace(trim(p->>'model'),'[[:space:]]','','g'));
 path text:=p->>'object_path'; doc_id uuid;
BEGIN
 SELECT access INTO r FROM parts_hq.members WHERE uid=who FOR SHARE;
 IF coalesce(r,'') NOT IN ('admin','office','technician','viewer') THEN RAISE EXCEPTION 'Sign in required'; END IF;
 IF p->>'op'='search' AND length(m) BETWEEN 1 AND 64 THEN
   RETURN coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY model=m DESC,model,brand,title) FROM
     (SELECT id,brand,model,title,object_path,link FROM parts_hq.manuals
       WHERE starts_with(model,m) ORDER BY model=m DESC,model,brand,title LIMIT 100)d),'[]');
 ELSIF p->>'op'='publish' AND r='admin' THEN
   IF path IS NOT NULL AND (NOT public.hq_manual_access(path,true) OR NOT EXISTS(
    SELECT FROM storage.objects WHERE bucket_id='hq-service-manuals' AND name=path AND metadata->>'mimetype'='application/pdf'
    AND (metadata->>'size')::bigint BETWEEN 1 AND 25000000)) THEN RAISE EXCEPTION 'Missing PDF'; END IF;
   INSERT INTO parts_hq.manuals(brand,model,title,object_path,link,creator)
     VALUES(trim(p->>'brand'),m,trim(p->>'title'),path,p->>'link',who) RETURNING id INTO doc_id;
   RETURN jsonb_build_object('id',doc_id);
 END IF;
 RAISE EXCEPTION 'Check permissions and model number';
END $$;
REVOKE ALL ON FUNCTION public.hq_manuals(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.hq_manuals(jsonb) TO authenticated;
COMMIT;

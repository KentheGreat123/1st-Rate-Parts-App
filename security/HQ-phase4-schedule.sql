-- After configuring the Vault values and deploying hq-push with JWT checks enabled.
CREATE EXTENSION IF NOT EXISTS pg_net;
CREATE EXTENSION IF NOT EXISTS pg_cron;
DO $$
BEGIN
 IF (SELECT count(DISTINCT name) FROM vault.decrypted_secrets WHERE name IN
 ('hq_project_url','hq_anon_jwt','hq_dispatch_secret') AND length(decrypted_secret)>0)<>3 THEN
 RAISE EXCEPTION 'Missing HQ scheduler secrets';END IF;
END $$;
SELECT cron.schedule('hq-deliver-notifications','* * * * *',$job$
 SELECT net.http_post(
  url:=(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='hq_project_url')||'/functions/v1/hq-push',
  headers:=jsonb_build_object('Content-Type','application/json',
   'Authorization','Bearer '||(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='hq_anon_jwt'),
   'x-hq-dispatch',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='hq_dispatch_secret')),
  body:='{"op":"dispatch"}'::jsonb,timeout_milliseconds:=55000)
$job$);

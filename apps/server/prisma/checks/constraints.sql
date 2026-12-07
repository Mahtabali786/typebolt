-- Verifies relations, constraints and delete behaviour against a migrated database.
-- Runs inside a transaction that is always rolled back, so it never leaves data behind.
-- Usage: npm run db:verify   (requires psql; reads DATABASE_URL from apps/server/.env)
\set ON_ERROR_STOP 1
\pset pager off
BEGIN;
-- Counts only this script's fixture rows (ids 00000000-0000-7000-8000-…), so the checks
-- give the same answer on a database that already holds development data.
CREATE FUNCTION pg_temp.fixtures(tbl text, col text) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE n bigint;
BEGIN
  EXECUTE format('SELECT count(*) FROM %I WHERE %I::text LIKE %L', tbl, col, '00000000-0000-7000-8000-%') INTO n;
  RETURN n;
END $$;
CREATE FUNCTION pg_temp.expect_fail(label text, stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE stmt; EXCEPTION WHEN others THEN RETURN 'PASS  ' || label || '  (' || SQLSTATE || ')'; END;
  RAISE EXCEPTION 'FAIL  % — statement succeeded', label;
END $$;
CREATE FUNCTION pg_temp.expect_ok(label text, stmt text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE stmt; RETURN 'PASS  ' || label; END $$;

-- Valid baseline data
INSERT INTO languages (code,name,native_name,direction) VALUES ('en','English','English','LTR') ON CONFLICT (code) DO NOTHING;
INSERT INTO users (id,email,username,updated_at) VALUES
 ('00000000-0000-7000-8000-000000000001','a@x.test','alice',now()),
 ('00000000-0000-7000-8000-000000000002','b@x.test','bob',now());
INSERT INTO user_profiles (user_id,display_name,updated_at) VALUES ('00000000-0000-7000-8000-000000000001','Alice',now());
INSERT INTO user_settings (user_id,updated_at) VALUES ('00000000-0000-7000-8000-000000000001',now());
INSERT INTO word_sets (id,slug,name,language_code,words,updated_at) VALUES ('00000000-0000-7000-8000-0000000000a1','check-words','Check words','en','{the,be}',now());
INSERT INTO typing_tests (id,mode,language_code,duration_seconds,word_set_id,seed,content,config_key)
 VALUES ('00000000-0000-7000-8000-0000000000b1','TIME','en',30,'00000000-0000-7000-8000-0000000000a1',1,'the be','time:30:en:standard:p0:n0');
INSERT INTO typing_attempts (id,user_id,test_id,context,status,expires_at,completed_at)
 VALUES ('00000000-0000-7000-8000-0000000000c1','00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-0000000000b1','CHALLENGE','COMPLETED',now()+interval '1h',now()+interval '30s');
INSERT INTO typing_results (attempt_id,wpm,raw_wpm,accuracy,consistency,correct_chars,incorrect_chars,extra_chars,missed_chars,duration_ms,speed_samples,key_stats)
 VALUES ('00000000-0000-7000-8000-0000000000c1',100,104,97.5,84,300,5,0,0,30000,'[]','{}');
INSERT INTO personal_records (id,user_id,config_key,result_id,updated_at) VALUES ('00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-000000000001','time:30:en:standard:p0:n0','00000000-0000-7000-8000-0000000000c1',now());
INSERT INTO attempt_replays (attempt_id,keystrokes) VALUES ('00000000-0000-7000-8000-0000000000c1','\x00');
INSERT INTO daily_challenges (id,starts_on,title,description,language_code,test_config,criteria) VALUES ('00000000-0000-7000-8000-0000000000e1','2026-12-06','t','d','en','{}','{}');
INSERT INTO seasons (id,number,name,starts_at,ends_at) VALUES ('00000000-0000-7000-8000-0000000000f1',9004,'Season 4',now(),now()+interval '90 days');

SELECT pg_temp.expect_ok  ('challenge attempt with matching owner', $s$INSERT INTO challenge_attempts (attempt_id,challenge_id,user_id,passed) VALUES ('00000000-0000-7000-8000-0000000000c1','00000000-0000-7000-8000-0000000000e1','00000000-0000-7000-8000-000000000001',true)$s$);
SELECT pg_temp.expect_fail('challenge attempt user must own the attempt (composite FK)', $s$INSERT INTO challenge_attempts (attempt_id,challenge_id,user_id,passed) VALUES ('00000000-0000-7000-8000-0000000000c1','00000000-0000-7000-8000-0000000000e1','00000000-0000-7000-8000-000000000002',true)$s$);
SELECT pg_temp.expect_ok  ('challenge reward on a passing attempt', $s$UPDATE challenge_attempts SET rewarded = true WHERE attempt_id = '00000000-0000-7000-8000-0000000000c1'$s$);
INSERT INTO typing_attempts (id,user_id,test_id,context,status,expires_at)
 VALUES ('00000000-0000-7000-8000-0000000000c3','00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-0000000000b1','CHALLENGE','IN_PROGRESS',now()+interval '1h');
SELECT pg_temp.expect_ok  ('challenge attempt issued without a verdict', $s$INSERT INTO challenge_attempts (attempt_id,challenge_id,user_id) VALUES ('00000000-0000-7000-8000-0000000000c3','00000000-0000-7000-8000-0000000000e1','00000000-0000-7000-8000-000000000001')$s$);
SELECT pg_temp.expect_fail('challenge reward needs a pass', $s$UPDATE challenge_attempts SET rewarded = true WHERE attempt_id = '00000000-0000-7000-8000-0000000000c3'$s$);
SELECT pg_temp.expect_fail('challenge reward paid once per player', $s$UPDATE challenge_attempts SET passed = true, rewarded = true WHERE attempt_id = '00000000-0000-7000-8000-0000000000c3'$s$);
DELETE FROM typing_attempts WHERE id = '00000000-0000-7000-8000-0000000000c3';
SELECT pg_temp.expect_fail('duplicate email', $s$INSERT INTO users (email,username,id,updated_at) VALUES ('a@x.test','zed','00000000-0000-7000-8000-000000000009',now())$s$);
SELECT pg_temp.expect_fail('TIME test requires duration', $s$INSERT INTO typing_tests (mode,language_code,content,config_key,id) VALUES ('TIME','en','x','k','00000000-0000-7000-8000-0000000000b2')$s$);
SELECT pg_temp.expect_fail('WORDS test requires word_count', $s$INSERT INTO typing_tests (mode,language_code,content,config_key,id) VALUES ('WORDS','en','x','k','00000000-0000-7000-8000-0000000000b3')$s$);
SELECT pg_temp.expect_fail('accuracy > 100', $s$UPDATE typing_results SET accuracy = 101$s$);
SELECT pg_temp.expect_fail('completed before started', $s$UPDATE typing_attempts SET completed_at = started_at - interval '1s'$s$);
SELECT pg_temp.expect_ok  ('key stats row with mode', $s$INSERT INTO key_performance (user_id,day,language_code,mode,kind,sequence,presses,errors,total_latency_ms) VALUES ('00000000-0000-7000-8000-000000000001','2026-12-06','en','TIME','KEY','a',2,1,10)$s$);
SELECT pg_temp.expect_fail('key errors > presses', $s$INSERT INTO key_performance (user_id,day,language_code,mode,kind,sequence,presses,errors,total_latency_ms) VALUES ('00000000-0000-7000-8000-000000000001','2026-12-06','en','TIME','KEY','b',1,2,10)$s$);
SELECT pg_temp.expect_fail('one PR per user per config', $s$INSERT INTO personal_records (id,user_id,config_key,result_id,updated_at) VALUES ('00000000-0000-7000-8000-0000000000d2','00000000-0000-7000-8000-000000000001','time:30:en:standard:p0:n0','00000000-0000-7000-8000-0000000000c1',now())$s$);
SELECT pg_temp.expect_fail('ranked competition needs a season', $s$INSERT INTO competitions (id,type,language_code,settings) VALUES ('00000000-0000-7000-8000-000000000101','RANKED','en','{}')$s$);
SELECT pg_temp.expect_ok  ('ranked competition with season', $s$INSERT INTO competitions (id,type,language_code,settings,season_id,room_code) VALUES ('00000000-0000-7000-8000-000000000102','RANKED','en','{}','00000000-0000-7000-8000-0000000000f1','K7QX')$s$);
SELECT pg_temp.expect_fail('room code unique while open', $s$INSERT INTO competitions (id,type,language_code,settings,room_code) VALUES ('00000000-0000-7000-8000-000000000103','PRIVATE','en','{}','K7QX')$s$);
SELECT pg_temp.expect_ok  ('cleared room codes can repeat (NULLs)', $s$INSERT INTO competitions (id,type,language_code,settings) VALUES ('00000000-0000-7000-8000-000000000104','PRIVATE','en','{}'),('00000000-0000-7000-8000-000000000105','PRIVATE','en','{}')$s$);
SELECT pg_temp.expect_fail('round_count > 9', $s$UPDATE competitions SET round_count = 10$s$);
SELECT pg_temp.expect_ok  ('participant joins', $s$INSERT INTO competition_participants (id,competition_id,user_id) VALUES ('00000000-0000-7000-8000-000000000201','00000000-0000-7000-8000-000000000102','00000000-0000-7000-8000-000000000001')$s$);
SELECT pg_temp.expect_fail('participant joins twice', $s$INSERT INTO competition_participants (id,competition_id,user_id) VALUES ('00000000-0000-7000-8000-000000000202','00000000-0000-7000-8000-000000000102','00000000-0000-7000-8000-000000000001')$s$);
SELECT pg_temp.expect_fail('season ends before start', $s$UPDATE seasons SET ends_at = starts_at$s$);
SELECT pg_temp.expect_fail('friend pair not canonical', $s$INSERT INTO friendships (user_low_id,user_high_id,requester_id) VALUES ('00000000-0000-7000-8000-000000000002','00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-000000000002')$s$);
SELECT pg_temp.expect_ok  ('canonical friend pair', $s$INSERT INTO friendships (user_low_id,user_high_id,requester_id) VALUES ('00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-000000000002','00000000-0000-7000-8000-000000000002')$s$);
SELECT pg_temp.expect_fail('requester outside pair', $s$UPDATE friendships SET requester_id = '00000000-0000-7000-8000-000000000009'$s$);
SELECT pg_temp.expect_fail('country code lower-case', $s$UPDATE user_profiles SET country_code = 'pk'$s$);
SELECT pg_temp.expect_fail('negative xp', $s$UPDATE user_profiles SET xp = -1$s$);
SELECT pg_temp.expect_fail('username must be lower-case handle', $s$UPDATE users SET username = 'Alice' WHERE username = 'alice'$s$);
SELECT pg_temp.expect_fail('email must be lower-case', $s$UPDATE users SET email = 'A@x.test' WHERE username = 'alice'$s$);
SELECT pg_temp.expect_fail('display name length', $s$UPDATE user_profiles SET display_name = ''$s$);
SELECT pg_temp.expect_fail('default duration range', $s$UPDATE user_settings SET default_duration_seconds = 4$s$);
SELECT pg_temp.expect_fail('session must expire after creation', $s$INSERT INTO auth_sessions (id,user_id,token_hash,family_id,expires_at,created_at) VALUES ('00000000-0000-7000-8000-000000000401','00000000-0000-7000-8000-000000000001','h1','00000000-0000-7000-8000-000000000402',now(),now())$s$);
SELECT pg_temp.expect_fail('Restrict: delete word set used by a test', $s$DELETE FROM word_sets$s$);
SELECT pg_temp.expect_fail('Restrict: delete test with attempts', $s$DELETE FROM typing_tests$s$);
SELECT pg_temp.expect_fail('Restrict: delete season with ratings/competitions', $s$DELETE FROM seasons$s$);
SELECT pg_temp.expect_fail('Restrict: delete language in use', $s$DELETE FROM languages$s$);

SELECT pg_temp.expect_ok  ('rules coach report', $s$INSERT INTO coach_reports (id,user_id,source,summary_hash,summary,advice) VALUES ('00000000-0000-7000-8000-000000000501','00000000-0000-7000-8000-000000000001','RULES','h','{}','{}')$s$);
SELECT pg_temp.expect_fail('AI coach report names its provider', $s$INSERT INTO coach_reports (id,user_id,source,summary_hash,summary,advice) VALUES ('00000000-0000-7000-8000-000000000502','00000000-0000-7000-8000-000000000001','AI','h','{}','{}')$s$);
SELECT pg_temp.expect_fail('coach token counts non-negative', $s$UPDATE coach_reports SET input_tokens = -1$s$);

-- Academy content and examinations
INSERT INTO typing_passages (id,slug,language_code,kind,content,updated_at) VALUES ('00000000-0000-7000-8000-000000000601','check-passage','en','PARAGRAPH','the be',now());
SELECT pg_temp.expect_ok  ('exam with a passage kind and a criterion', $s$INSERT INTO exam_templates (id,slug,title,description,language_code,duration_seconds,passage_kind,min_wpm,updated_at) VALUES ('00000000-0000-7000-8000-000000000602','check-exam','t','d','en',300,'PARAGRAPH',30,now())$s$);
SELECT pg_temp.expect_fail('exam needs exactly one passage source', $s$UPDATE exam_templates SET passage_id = '00000000-0000-7000-8000-000000000601' WHERE slug = 'check-exam'$s$);
SELECT pg_temp.expect_fail('exam needs a passage source', $s$UPDATE exam_templates SET passage_kind = NULL WHERE slug = 'check-exam'$s$);
SELECT pg_temp.expect_fail('exam needs a passing criterion', $s$UPDATE exam_templates SET min_wpm = NULL WHERE slug = 'check-exam'$s$);
SELECT pg_temp.expect_fail('exam duration 30-3600 s', $s$UPDATE exam_templates SET duration_seconds = 10 WHERE slug = 'check-exam'$s$);
SELECT pg_temp.expect_fail('exam accuracy within 0-100', $s$UPDATE exam_templates SET min_accuracy = 101 WHERE slug = 'check-exam'$s$);
SELECT pg_temp.expect_fail('word set not empty', $s$UPDATE word_sets SET words = '{}' WHERE slug = 'check-words'$s$);
INSERT INTO exam_attempts (attempt_id,template_id,criteria) VALUES ('00000000-0000-7000-8000-0000000000c1','00000000-0000-7000-8000-000000000602','{}');
SELECT pg_temp.expect_fail('Restrict: delete exam template with sittings', $s$DELETE FROM exam_templates WHERE slug = 'check-exam'$s$);
INSERT INTO exam_templates (id,slug,title,description,language_code,duration_seconds,passage_id,require_completion,updated_at) VALUES ('00000000-0000-7000-8000-000000000603','check-exam-fixed','t','d','en',60,'00000000-0000-7000-8000-000000000601',true,now());
SELECT pg_temp.expect_fail('Restrict: delete passage used by an exam', $s$DELETE FROM typing_passages WHERE slug = 'check-passage'$s$);

-- Hard-delete cascade: removing alice removes all her personal data
INSERT INTO admin_audit_logs (id,actor_id,action,target_type,target_id) VALUES ('00000000-0000-7000-8000-000000000301','00000000-0000-7000-8000-000000000001','user.suspend','user','x');
UPDATE competitions SET host_id = '00000000-0000-7000-8000-000000000001' WHERE id = '00000000-0000-7000-8000-000000000102';
-- Bob raced on the same text, so the shared test must outlive Alice's account.
INSERT INTO typing_attempts (id,user_id,test_id,context,status,expires_at)
 VALUES ('00000000-0000-7000-8000-0000000000c2','00000000-0000-7000-8000-000000000002','00000000-0000-7000-8000-0000000000b1','COMPETITION','IN_PROGRESS',now()+interval '1h');
DELETE FROM users WHERE id = '00000000-0000-7000-8000-000000000001';
SELECT CASE WHEN
  pg_temp.fixtures('typing_attempts','id')=1 AND pg_temp.fixtures('typing_results','attempt_id')=0 AND
  pg_temp.fixtures('attempt_replays','attempt_id')=0 AND pg_temp.fixtures('personal_records','user_id')=0 AND
  pg_temp.fixtures('challenge_attempts','user_id')=0 AND pg_temp.fixtures('user_profiles','user_id')=0 AND
  pg_temp.fixtures('user_settings','user_id')=0 AND pg_temp.fixtures('competition_participants','user_id')=0 AND
  pg_temp.fixtures('friendships','user_low_id')=0 AND pg_temp.fixtures('coach_reports','user_id')=0 AND
  pg_temp.fixtures('exam_attempts','attempt_id')=0
  THEN 'PASS  user delete cascades personal data' ELSE 'FAIL  cascade incomplete' END;
SELECT CASE WHEN (SELECT actor_id FROM admin_audit_logs WHERE id='00000000-0000-7000-8000-000000000301') IS NULL
  AND pg_temp.fixtures('admin_audit_logs','id')=1
  AND (SELECT host_id FROM competitions WHERE id='00000000-0000-7000-8000-000000000102') IS NULL
  AND pg_temp.fixtures('typing_tests','id')=1
  THEN 'PASS  audit log / hosted competition / shared test survive (SetNull, no cascade)' ELSE 'FAIL  SetNull behaviour' END;
DELETE FROM typing_attempts WHERE id = '00000000-0000-7000-8000-0000000000c2';
SELECT CASE WHEN pg_temp.fixtures('typing_tests','id')=0
  THEN 'PASS  a test (and any custom text) is deleted with its last attempt' ELSE 'FAIL  orphaned typing test kept' END;
ROLLBACK;

-- A typing test holds the issued text (which can be a user's own custom text). Tests are not
-- owned by a user because a race shares one test between several attempts, so they cannot
-- cascade from users. Instead, a test is deleted when its last attempt is deleted — on every
-- path, including account deletion (users → typing_attempts cascade). See docs/DATABASE.md §10.

CREATE FUNCTION delete_orphaned_typing_test() RETURNS trigger AS $$
BEGIN
  DELETE FROM typing_tests t
  WHERE t.id = OLD.test_id
    AND NOT EXISTS (SELECT 1 FROM typing_attempts a WHERE a.test_id = OLD.test_id);
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER typing_attempts_delete_orphaned_test
AFTER DELETE ON typing_attempts
FOR EACH ROW EXECUTE FUNCTION delete_orphaned_typing_test();

-- Remove tests already orphaned before this rule existed.
DELETE FROM typing_tests t WHERE NOT EXISTS (SELECT 1 FROM typing_attempts a WHERE a.test_id = t.id);

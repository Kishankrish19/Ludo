-- Keep the durable aggregate for recovery and project searchable relations
-- in the same transaction as the originating write.
CREATE TABLE "PlayerProfile" (
 account text PRIMARY KEY REFERENCES "Account"(id) ON DELETE CASCADE,
 display_name text NOT NULL, region text NOT NULL, private boolean NOT NULL,
 xp integer NOT NULL CHECK(xp>=0), rating integer NOT NULL CHECK(rating>=0),
 wins integer NOT NULL, matches integer NOT NULL, highest integer NOT NULL
);
CREATE INDEX player_rank ON "PlayerProfile" (rating DESC);
CREATE INDEX region_rank ON "PlayerProfile" (region,rating DESC);
CREATE TABLE "Wallet" (account text PRIMARY KEY REFERENCES "Account"(id) ON DELETE CASCADE,
 balance integer NOT NULL CHECK(balance>=0));
CREATE TABLE "Relationship" (
 account text REFERENCES "Account"(id) ON DELETE CASCADE, target text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('friends','requests','blocked','group','invites')),
 PRIMARY KEY(account,target,kind),CHECK(account<>target)
);
CREATE INDEX relationship_inverse ON "Relationship" (target,kind);
CREATE TABLE "Ownership" (
 account text REFERENCES "Account"(id) ON DELETE CASCADE, item text NOT NULL,
 kind text NOT NULL, equipped boolean NOT NULL, PRIMARY KEY(account,item,kind)
);
CREATE TABLE "ChallengeProgress" (
 account text REFERENCES "Account"(id) ON DELETE CASCADE,
 code text NOT NULL, progress integer NOT NULL CHECK(progress>=0), PRIMARY KEY(account,code)
);
CREATE TABLE "RatingHistory" (
 account text REFERENCES "Account"(id) ON DELETE CASCADE,
 match_id text, finished bigint NOT NULL, change integer NOT NULL, place integer NOT NULL,
 PRIMARY KEY(account,match_id)
);
CREATE INDEX rank_history_time ON "RatingHistory"(finished DESC);
CREATE TABLE "MatchSeat" (
 match_id text REFERENCES "Match"(id) ON DELETE CASCADE, player text, colour smallint NOT NULL CHECK(colour BETWEEN 0 AND 6),
 is_bot boolean NOT NULL, placement smallint NOT NULL, captures integer NOT NULL, sixes integer NOT NULL,
 PRIMARY KEY(match_id,player),UNIQUE(match_id,colour)
);
CREATE INDEX match_players ON "MatchSeat"(player);
CREATE TABLE "RoomSeat" (
 room text REFERENCES "Room"(id) ON DELETE CASCADE, player text, colour smallint NOT NULL CHECK(colour BETWEEN 0 AND 6),
 ready boolean NOT NULL, PRIMARY KEY(room,player), UNIQUE(room,colour),UNIQUE(player)
);
CREATE TABLE "TournamentSeat" (
 tournament text REFERENCES "Tournament"(id) ON DELETE CASCADE, player text, ready boolean NOT NULL,
 points integer NOT NULL, PRIMARY KEY(tournament,player)
);
CREATE TABLE "TournamentRound" (
 tournament text REFERENCES "Tournament"(id) ON DELETE CASCADE, stage integer, room text,
 winner text, PRIMARY KEY(tournament,stage,room)
);
CREATE FUNCTION project_player() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a jsonb := NEW.value;
BEGIN
 INSERT INTO "PlayerProfile" VALUES(NEW.id,a->>'name',a->>'region',(a->>'private')::boolean,(a->>'xp')::int,(a->>'rating')::int,(a#>>'{stats,wins}')::int,(a#>>'{stats,matches}')::int,(a->>'highest')::int)
 ON CONFLICT(account) DO UPDATE SET display_name=excluded.display_name,region=excluded.region,private=excluded.private,xp=excluded.xp,rating=excluded.rating,wins=excluded.wins,matches=excluded.matches,highest=excluded.highest;
 INSERT INTO "Wallet" VALUES(NEW.id,(a->>'coins')::int) ON CONFLICT(account) DO UPDATE SET balance=excluded.balance;
 DELETE FROM "Relationship" WHERE account=NEW.id;
 INSERT INTO "Relationship" SELECT NEW.id,rel.target,kind FROM unnest(ARRAY['friends','requests','blocked','group','invites']) AS kind CROSS JOIN LATERAL jsonb_array_elements_text(a->kind) AS rel(target);
 DELETE FROM "Ownership" WHERE account=NEW.id;
 INSERT INTO "Ownership" SELECT NEW.id,item,kind,EXISTS(SELECT 1 FROM jsonb_each_text(a->'equip') e WHERE e.value=item) FROM unnest(ARRAY['badges','inventory']) AS kind CROSS JOIN LATERAL jsonb_array_elements_text(a->kind) AS owned(item);
 INSERT INTO "ChallengeProgress" SELECT NEW.id,key,value::int FROM jsonb_each_text(a->'missions') ON CONFLICT(account,code) DO UPDATE SET progress=excluded.progress;
 INSERT INTO "RatingHistory" SELECT NEW.id,h->>'id',(h->>'at')::bigint,(h->>'rating')::int,(h->>'place')::int FROM jsonb_array_elements(a->'history') h WHERE h->>'mode'='Ranked' ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER player_projection AFTER INSERT OR UPDATE ON "Account" FOR EACH ROW EXECUTE FUNCTION project_player();
CREATE FUNCTION project_match() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 DELETE FROM "MatchSeat" WHERE match_id=NEW.id;
 INSERT INTO "MatchSeat" SELECT NEW.id,p->>'id',(p->>'color')::int,coalesce((p->>'bot')::boolean,false),pos,(p->>'captures')::int,(p->>'sixes')::int
 FROM jsonb_array_elements(NEW.value->'players') p JOIN jsonb_array_elements_text(NEW.value->'order') WITH ORDINALITY AS places(pid,pos) ON pid=p->>'id';
 RETURN NEW;
END $$;
CREATE TRIGGER match_projection AFTER INSERT OR UPDATE ON "Match" FOR EACH ROW EXECUTE FUNCTION project_match();
CREATE FUNCTION project_room() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.value->'seats'=OLD.value->'seats' THEN RETURN NEW; END IF;
 DELETE FROM "RoomSeat" WHERE room=NEW.id;
 INSERT INTO "RoomSeat" SELECT NEW.id,p->>'id',(p->>'color')::int,coalesce((p->>'ready')::boolean,false) FROM jsonb_array_elements(NEW.value->'seats') p;
 RETURN NEW;
END $$;
CREATE TRIGGER room_projection AFTER INSERT OR UPDATE ON "Room" FOR EACH ROW EXECUTE FUNCTION project_room();
CREATE FUNCTION project_cup() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 DELETE FROM "TournamentSeat" WHERE tournament=NEW.id;
 DELETE FROM "TournamentRound" WHERE tournament=NEW.id;
 INSERT INTO "TournamentSeat" SELECT NEW.id,p,(NEW.value->'ready')?p,coalesce((NEW.value->'points'->>p)::int,0) FROM jsonb_array_elements_text(NEW.value->'ids') p;
 INSERT INTO "TournamentRound" SELECT NEW.id,stage,m->>'code',m->>'winner' FROM jsonb_array_elements(NEW.value->'rounds') WITH ORDINALITY AS rounds(games,stage) CROSS JOIN LATERAL jsonb_array_elements(games) m;
 RETURN NEW;
END $$;
CREATE TRIGGER cup_projection AFTER INSERT OR UPDATE ON "Tournament" FOR EACH ROW EXECUTE FUNCTION project_cup();
UPDATE "Account" SET value=value;
UPDATE "Room" SET value=value;
UPDATE "Match" SET value=value;
UPDATE "Tournament" SET value=value;


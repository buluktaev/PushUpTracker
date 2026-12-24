ALTER TABLE "Participant" ADD COLUMN "removedAt" TIMESTAMP(3);

-- Параллельные запросы на вход создавали несколько участников на одного человека:
-- переносим их тренировки к самой ранней записи, остальные удаляем.
CREATE TEMP TABLE "_participant_merge" AS
SELECT "id", first_value("id") OVER (PARTITION BY "roomId", "userId" ORDER BY "createdAt", "id") AS "keepId"
FROM "Participant"
WHERE "userId" IS NOT NULL;

UPDATE "Session" s SET "participantId" = m."keepId"
FROM "_participant_merge" m
WHERE s."participantId" = m."id" AND m."id" <> m."keepId";

DELETE FROM "Participant" p USING "_participant_merge" m
WHERE p."id" = m."id" AND m."id" <> m."keepId";

DROP TABLE "_participant_merge";

CREATE UNIQUE INDEX "Participant_roomId_userId_key" ON "Participant"("roomId", "userId");

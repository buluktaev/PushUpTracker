-- Supabase открывает таблицы схемы public через Data API с публичным anon-ключом.
-- Приложение ходит в базу владельцем таблиц, на него RLS без политик не действует.
ALTER TABLE "Room" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Profile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Participant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS "_prisma_migrations" ENABLE ROW LEVEL SECURITY;

import type { SQLiteDatabase } from 'expo-sqlite';
import { getMe, listMembers, type Member } from '@/db/repo';
import { useDbQuery } from '@/db/bus';

// The last known answer, so a new screen draws my cat at once instead of a moment later.
let lastMe: Member | null = null;
const readMe = async (db: SQLiteDatabase) => (lastMe = await getMe(db));

/** The member using this phone (null until onboarding is done). */
export function useMe() {
  const q = useDbQuery(readMe, [], lastMe);
  return { ...q, loading: q.loading && !q.data };
}

export function useMembers() {
  return useDbQuery(listMembers, [], [] as Member[]);
}

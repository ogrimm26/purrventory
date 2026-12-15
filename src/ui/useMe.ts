import { getMe, listMembers, type Member } from '@/db/repo';
import { useDbQuery } from '@/db/bus';

/** The member using this phone (null until onboarding is done). */
export function useMe() {
  return useDbQuery(getMe, [], null as Member | null);
}

export function useMembers() {
  return useDbQuery(listMembers, [], [] as Member[]);
}

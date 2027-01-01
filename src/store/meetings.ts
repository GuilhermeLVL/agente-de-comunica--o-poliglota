/** Meetings are kept in this browser only. What is read back is checked, because anyone can edit local storage. */
import type { Utterance } from '../core/types.ts';

export interface SavedMeeting { id: string; title: string; createdAt: string; talk: Utterance[] }
const KEY = 'poliglota.meetings';

const isLine = (v: unknown): v is Utterance => {
  const u = v as Utterance;
  return !!u && typeof u.id === 'string' && (u.channel === 'me' || u.channel === 'them') && [u.lang, u.text, u.translation].every((x) => typeof x === 'string') && Number.isFinite(u.start) && Number.isFinite(u.end);
};
export function parseMeetings(raw: string | null): SavedMeeting[] {
  try {
    const v: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(v)) return [];
    return (v as SavedMeeting[]).filter((m) => m && typeof m.id === 'string' && typeof m.title === 'string' && !Number.isNaN(Date.parse(m.createdAt)) && Array.isArray(m.talk) && m.talk.every(isLine)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch { return []; }
}
export const listMeetings = (s: Storage = localStorage) => parseMeetings(s.getItem(KEY));
/** Returns false when the browser has no room left. */
export function saveMeeting(m: SavedMeeting, s: Storage = localStorage): boolean {
  try { s.setItem(KEY, JSON.stringify([m, ...listMeetings(s).filter((x) => x.id !== m.id)])); return true; } catch { return false; }
}
export function deleteMeeting(id: string, s: Storage = localStorage) { s.setItem(KEY, JSON.stringify(listMeetings(s).filter((m) => m.id !== id))); }

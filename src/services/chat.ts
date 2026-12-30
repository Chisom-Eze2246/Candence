/*
 * Coach chat history across devices.
 *
 * Every message is saved to Supabase as it is sent (chat_messages). On load, the cloud
 * copy and this device's copy are merged by message id, so nothing is lost either way,
 * and any message that only this device has (sent offline, or before cloud saving
 * existed) is uploaded then. The greeting shown to new users stays on the device.
 */
import type { ChatMessage } from '../types';

/** How many messages a device keeps and shows. */
export const CHAT_KEEP = 300;

export const isWelcome = (m: ChatMessage) => m.id.startsWith('c-welcome');

/** When a message was sent, in ms. Older messages only carry it inside their id (makeId). */
export const messageTime = (m: ChatMessage): number => {
  if (m.createdAt) {
    const t = Date.parse(m.createdAt);
    if (Number.isFinite(t)) return t;
  }
  const fromId = m.id.match(/-(\d{13})(?:-|$)/);
  return fromId ? Number(fromId[1]) : 0;
};

/** The same message with its send time filled in, ready to save. */
export const withCreatedAt = (m: ChatMessage): ChatMessage =>
  m.createdAt ? m : { ...m, createdAt: new Date(messageTime(m) || Date.now()).toISOString() };

/**
 * One history from the cloud and this device: every message once, oldest first.
 * A greeting is kept only while it is the first thing in the chat, so a new device's
 * greeting doesn't land in the middle of an existing conversation.
 */
export const mergeChat = (cloud: ChatMessage[], local: ChatMessage[]): ChatMessage[] => {
  const byId = new Map<string, ChatMessage>();
  local.forEach((m) => byId.set(m.id, m));
  cloud.forEach((m) => byId.set(m.id, { ...byId.get(m.id), ...m }));
  // Same time (sent within the same millisecond): the question comes before its answer.
  const sorted = [...byId.values()].sort(
    (a, b) => messageTime(a) - messageTime(b) || (a.sender === b.sender ? 0 : a.sender === 'user' ? -1 : 1),
  );
  const firstReal = sorted.findIndex((m) => !isWelcome(m));
  const kept = sorted.filter((m, i) => !isWelcome(m) || firstReal === -1 || i < firstReal);
  return kept.slice(-CHAT_KEEP);
};

/**
 * Messages this device has that the cloud is missing. When the cloud returned a full
 * page, anything older than its oldest message may simply not have been loaded, so
 * only newer messages count as missing.
 */
export const missingFromCloud = (cloud: ChatMessage[], local: ChatMessage[], pageFull: boolean): ChatMessage[] => {
  const ids = new Set(cloud.map((m) => m.id));
  const oldest = pageFull && cloud.length ? messageTime(cloud[0]) : -Infinity;
  return local.filter((m) => !isWelcome(m) && !m.id.startsWith('c-err') && !ids.has(m.id) && messageTime(m) >= oldest).map(withCreatedAt);
};

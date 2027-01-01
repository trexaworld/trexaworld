import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

import { CHAT_GAP_SECONDS } from "@/lib/chatLimits";
import { isReadyBody, READY_BODIES } from "@/lib/readyAnswers";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { isHateful, maskName, maskText } from "@/lib/maskName";

/** What people typed themselves. */
const VISIBLE_MESSAGES = 60;
/** Ready answers come by the dozen: more of them would push the talk out. */
const VISIBLE_READY = 8;
/** Quoted: the colon in them means something to the database's address. */
const READY_LIST = `(${READY_BODIES.map((body) => `"${body}"`).join(",")})`;
const MODERATION_MESSAGES = 200;
const MAX_LOCAL_MESSAGES = 500;
const LIST_CACHE_MS = 1_000;

export interface ChatMessage {
  id: string;
  seq: number;
  name: string;
  countryCode: string | null;
  body: string;
  createdAt: string;
  /** Said by the site, not by a player. */
  isSystem?: boolean;
}

export interface ModerationMessage extends ChatMessage {
  hidden: boolean;
  reports: number;
  banned: boolean;
}

export type ModerationAction = "hide" | "restore" | "ban" | "unban";

export type PostChatResult =
  | { ok: true; message: ChatMessage }
  | { ok: false; reason: "banned" | "slow" | "unavailable" };

interface ChatRow {
  id: string;
  seq: number;
  author_name: string;
  country_code: string | null;
  body: string;
  created_at: string;
}

export function chatRowToMessage(row: ChatRow): ChatMessage {
  return {
    id: row.id,
    seq: Number(row.seq),
    name: maskName(row.author_name),
    countryCode: row.country_code,
    body: maskText(row.body),
    createdAt: row.created_at,
  };
}

// ---------------------------------------------------------------------------
// Local fallback, shared between route bundles through globalThis
// ---------------------------------------------------------------------------

interface LocalMessage extends ChatMessage {
  authorKey: string;
  hidden: boolean;
  reviewed: boolean;
  reporters: string[];
}

interface LocalChatState {
  lastSeq: number;
  messages: LocalMessage[];
  banned: string[];
}

const shared = globalThis as typeof globalThis & {
  __chatState?: Promise<LocalChatState>;
  __chatLastPost?: Map<string, number>;
};

const LOCAL_FILE = path.join(process.cwd(), ".data", "chat.json");

function getLocalChat(): Promise<LocalChatState> {
  shared.__chatState ??= fs
    .readFile(LOCAL_FILE, "utf8")
    .then((raw) => JSON.parse(raw) as LocalChatState)
    .catch(() => ({ lastSeq: 0, messages: [], banned: [] }));
  return shared.__chatState;
}

let writeQueue: Promise<void> = Promise.resolve();

function saveLocalChat(state: LocalChatState) {
  writeQueue = writeQueue
    .then(async () => {
      await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
      await fs.writeFile(`${LOCAL_FILE}.tmp`, JSON.stringify(state), "utf8");
      await fs.rename(`${LOCAL_FILE}.tmp`, LOCAL_FILE);
    })
    .catch(() => undefined);
}

function toPublic(message: LocalMessage): ChatMessage {
  const { id, seq, name, countryCode, body, createdAt } = message;
  return {
    id,
    seq,
    name: maskName(name),
    countryCode,
    body: maskText(body),
    createdAt,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

let listCache: { messages: ChatMessage[]; expiresAt: number } | null = null;
let inflightList: Promise<ChatMessage[]> | null = null;

/** Latest visible messages, oldest first. */
export async function listChatMessages(): Promise<ChatMessage[]> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const state = await getLocalChat();
    const visible = state.messages.filter(
      (message) => !message.hidden && !isHateful(message.body),
    );
    return [
      ...visible.filter(({ body }) => !isReadyBody(body)).slice(-VISIBLE_MESSAGES),
      ...visible.filter(({ body }) => isReadyBody(body)).slice(-VISIBLE_READY),
    ]
      .sort((a, b) => a.seq - b.seq)
      .map(toPublic);
  }

  if (listCache && listCache.expiresAt > Date.now()) return listCache.messages;
  inflightList ??= (async () => {
    const newest = () =>
      supabase
        .from("chat_messages")
        .select("id, seq, author_name, country_code, body, created_at")
        .eq("hidden", false)
        .order("seq", { ascending: false });
    const [typed, ready] = await Promise.all([
      newest().not("body", "in", READY_LIST).limit(VISIBLE_MESSAGES),
      newest().filter("body", "in", READY_LIST).limit(VISIBLE_READY),
    ]);
    let rows = [...(typed.data ?? []), ...(ready.data ?? [])] as ChatRow[];
    if (typed.error || ready.error) {
      // An unsorted chat is better than an empty one.
      const all = await newest().limit(VISIBLE_MESSAGES);
      if (all.error) {
        console.error("[chat] Supabase read failed:", all.error.message);
        return listCache?.messages ?? [];
      }
      console.warn("[chat] Could not split the list:", (typed.error ?? ready.error)?.message);
      rows = all.data as ChatRow[];
    }
    const messages = rows
      // Written before the filter knew better.
      .filter(({ body }) => !isHateful(body))
      .map(chatRowToMessage)
      .sort((a, b) => a.seq - b.seq);
    listCache = { messages, expiresAt: Date.now() + LIST_CACHE_MS };
    return messages;
  })().finally(() => {
    inflightList = null;
  });
  return inflightList;
}

/** As it was written, unmasked: only for looking the author up. */
export async function getMessageAuthorName(id: string): Promise<string | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const state = await getLocalChat();
    return (
      state.messages.find((message) => message.id === id && !message.hidden)
        ?.name ?? null
    );
  }
  const { data, error } = await supabase
    .from("chat_messages")
    .select("author_name")
    .eq("id", id)
    .eq("hidden", false)
    .maybeSingle();
  if (error) throw new Error(`[chat] ${error.message}`);
  return (data?.author_name as string | undefined) ?? null;
}

export async function postChatMessage(input: {
  authorKey: string;
  name: string;
  countryCode: string | null;
  body: string;
}): Promise<PostChatResult> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase.rpc("post_chat_message", {
      p_author_key: input.authorKey,
      p_author_name: input.name,
      p_country_code: input.countryCode,
      p_body: input.body,
      p_gap_seconds: CHAT_GAP_SECONDS,
    });
    if (error) {
      console.error("[chat] Supabase write failed:", error.message);
      return { ok: false, reason: "unavailable" };
    }
    const result = data as { error?: "banned" | "slow"; message?: ChatRow };
    if (!result.message) {
      return { ok: false, reason: result.error ?? "unavailable" };
    }
    listCache = null;
    return { ok: true, message: chatRowToMessage(result.message) };
  }

  const state = await getLocalChat();
  if (state.banned.includes(input.authorKey)) {
    return { ok: false, reason: "banned" };
  }
  const lastPost = (shared.__chatLastPost ??= new Map());
  const nowMs = Date.now();
  if (nowMs - (lastPost.get(input.authorKey) ?? 0) < CHAT_GAP_SECONDS * 1_000) {
    return { ok: false, reason: "slow" };
  }
  if (lastPost.size > 10_000) lastPost.clear();
  lastPost.set(input.authorKey, nowMs);

  state.lastSeq += 1;
  const message: LocalMessage = {
    id: crypto.randomUUID(),
    seq: state.lastSeq,
    name: input.name,
    countryCode: input.countryCode,
    body: input.body,
    createdAt: new Date(nowMs).toISOString(),
    authorKey: input.authorKey,
    hidden: false,
    reviewed: false,
    reporters: [],
  };
  state.messages = [...state.messages, message].slice(-MAX_LOCAL_MESSAGES);
  saveLocalChat(state);
  return { ok: true, message: toPublic(message) };
}

/** Newest first, including hidden messages. */
export async function listForModeration(): Promise<ModerationMessage[] | null> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase.rpc("list_chat_for_moderation", {
      p_limit: MODERATION_MESSAGES,
    });
    if (error) {
      console.error("[chat] Moderation read failed:", error.message);
      return null;
    }
    type Row = ChatRow & { hidden: boolean; reports: number; banned: boolean };
    return (data as Row[]).map((row) => ({
      ...chatRowToMessage(row),
      // Moderators judge what was really written.
      body: row.body,
      hidden: row.hidden,
      reports: Number(row.reports),
      banned: row.banned,
    }));
  }

  const state = await getLocalChat();
  return state.messages
    .slice(-MODERATION_MESSAGES)
    .reverse()
    .map((message) => ({
      ...toPublic(message),
      body: message.body,
      hidden: message.hidden,
      reports: message.reporters.length,
      banned: state.banned.includes(message.authorKey),
    }));
}

export async function moderateChatMessage(
  messageId: string,
  action: ModerationAction,
): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.rpc("moderate_chat_message", {
      p_message_id: messageId,
      p_action: action,
    });
    if (error) console.error("[chat] Moderation failed:", error.message);
    listCache = null;
    return !error;
  }

  const state = await getLocalChat();
  const message = state.messages.find((entry) => entry.id === messageId);
  if (!message) return false;
  if (action === "hide") {
    message.hidden = true;
  } else if (action === "restore") {
    message.hidden = false;
    message.reviewed = true;
  } else {
    state.banned = state.banned.filter((key) => key !== message.authorKey);
    if (action === "ban") {
      state.banned.push(message.authorKey);
      for (const entry of state.messages) {
        if (entry.authorKey === message.authorKey) entry.hidden = true;
      }
    }
  }
  saveLocalChat(state);
  return true;
}

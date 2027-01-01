"use client";

import { useState, type FormEvent } from "react";
import { Dices, Loader2 } from "lucide-react";

import { CHAT_NAME_MAX_LENGTH, CHAT_NAME_MIN_LENGTH } from "@/lib/chatLimits";
import { useT } from "@/components/LanguageProvider";
import { getSuggestedWords, suggestName } from "@/lib/suggestName";

/** Used by the chat and by the first complaint. */
export function NicknameForm({
  id,
  current,
  action,
  onClaim,
  onDone,
}: {
  id: string;
  current: string | null;
  action: string;
  onClaim: (name: string) => Promise<string | null>;
  onDone: () => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState(() => current ?? suggestName());
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isReady = draft.trim().length >= CHAT_NAME_MIN_LENGTH && !isSaving;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isReady) return;
    setIsSaving(true);
    const problem = await onClaim(draft.trim());
    setIsSaving(false);
    setError(problem);
    if (!problem) onDone();
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex h-14 items-center rounded-[18px] bg-cell pe-1.5 ps-5">
        <input
          id={id}
          value={draft}
          // One tap and typing replaces the suggestion.
          onFocus={(event) => {
            if (!current || getSuggestedWords(current)) event.target.select();
          }}
          onChange={(event) => {
            setDraft(event.target.value);
            setError(null);
          }}
          maxLength={CHAT_NAME_MAX_LENGTH}
          placeholder={t("Nickname")}
          aria-label={t("Nickname")}
          autoComplete="off"
          autoCapitalize="off"
          enterKeyHint="done"
          className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-sub"
        />
        {current ? null : (
          <button
            type="button"
            onClick={() => {
              setDraft(suggestName());
              setError(null);
            }}
            aria-label={t("Another suggestion")}
            className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sub"
          >
            <Dices className="h-[22px] w-[22px]" strokeWidth={2} />
          </button>
        )}
        <button
          type="submit"
          disabled={!isReady}
          className="press flex h-11 min-w-20 shrink-0 items-center justify-center rounded-[13px] bg-ink px-5 text-[16px] font-bold text-page disabled:bg-fill-strong disabled:text-sub"
        >
          {isSaving ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-label={t("Saving")} />
          ) : (
            action
          )}
        </button>
      </div>
      <p
        role={error ? "alert" : undefined}
        className={`px-5 pt-2 text-[13px] ${error ? "text-accent-text" : "text-sub"}`}
      >
        {t(
          error ??
            (current
              ? "First come, first served. Anyone can take your old one."
              : "First come, first served. You can change it later."),
        )}
      </p>
    </form>
  );
}

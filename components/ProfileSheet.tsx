"use client";

import { memo } from "react";

import { Flag } from "@/components/Flag";
import { NicknameForm } from "@/components/NicknameForm";
import { OldNames } from "@/components/OldNames";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";
import type { CountryDefinition } from "@/data/countries";
import { cn } from "@/lib/utils";

/** Everything about the visitor in one place: name, side, day or night. */
function ProfileSheetComponent({
  open,
  nickname,
  home,
  origin,
  isDark,
  onClose,
  onClaim,
  onSaved,
  onPickCountry,
  onGoBack,
  onToggleTheme,
}: {
  open: boolean;
  nickname: string | null;
  home: CountryDefinition | null;
  /** Where they really are, when they fight for another country. */
  origin: CountryDefinition | null;
  isDark: boolean;
  onClose: () => void;
  onClaim: (name: string) => Promise<string | null>;
  onSaved: () => void;
  onPickCountry: () => void;
  onGoBack: () => void;
  onToggleTheme: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="You"
      header={
        <SheetTitle
          title={nickname ?? "You"}
          subtitle={nickname ? "Everyone sees this" : "Pick a nickname to play"}
        />
      }
    >
      <SheetBody className="space-y-2.5 pt-1 pb-6">
        <NicknameForm
          key={nickname}
          id="profile-nickname"
          current={nickname}
          action="Save"
          onClaim={onClaim}
          onDone={onSaved}
        />
        {open && nickname ? (
          <OldNames
            key={`old-${nickname}`}
            url="/api/nickname?names=1"
            note="Everyone can see these."
          />
        ) : null}
        <div className="rounded-[24px] bg-cell p-4">
          <div className="flex items-center gap-3.5">
            <span className="text-[38px] leading-none">
              <Flag country={home} isLarge />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-sub">You fight for</span>
              <span className="block truncate text-[17px] leading-tight font-semibold text-ink">
                {home?.name ?? "Nobody yet"}
              </span>
            </span>
            <button
              type="button"
              onClick={onPickCountry}
              className="press h-11 shrink-0 rounded-full bg-fill px-4 text-[15px] font-semibold text-ink"
            >
              Change
            </button>
          </div>
          {origin ? (
            <>
              <p className="pt-3 text-[15px] leading-snug text-pretty text-sub">
                You are in <Flag country={origin} /> {origin.name}. Everyone sees that
                too.
              </p>
              <button
                type="button"
                onClick={onGoBack}
                className="press mt-3 h-11 w-full rounded-full bg-fill px-4 text-[15px] font-semibold text-ink"
              >
                Fight for {origin.name} again
              </button>
            </>
          ) : null}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isDark}
          onClick={onToggleTheme}
          className="flex h-14 w-full cursor-pointer items-center justify-between rounded-[24px] bg-cell px-4 text-[17px] text-ink"
        >
          Dark mode
          <span
            aria-hidden="true"
            className={cn(
              "flex h-[31px] w-[51px] items-center rounded-full p-0.5",
              isDark ? "justify-end bg-live" : "bg-fill-strong",
            )}
          >
            <span className="h-[27px] w-[27px] rounded-full bg-white shadow-sm" />
          </span>
        </button>
      </SheetBody>
    </Sheet>
  );
}

export const ProfileSheet = memo(ProfileSheetComponent);
export default ProfileSheet;

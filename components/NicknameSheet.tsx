"use client";

import { memo } from "react";

import { NicknameForm } from "@/components/NicknameForm";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";

function NicknameSheetComponent({
  open,
  current,
  onClose,
  onClaim,
  onDone,
}: {
  open: boolean;
  /** The one they have, when they came to change it. */
  current: string | null;
  onClose: () => void;
  onClaim: (name: string) => Promise<string | null>;
  onDone: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Pick a nickname"
      side="right"
      header={
        <SheetTitle
          title={current ? "Change your nickname" : "What do we call you?"}
          subtitle={
            current
              ? `You are ${current} now. Old nicknames stay visible.`
              : "Pick a nickname. Everyone will see it."
          }
        />
      }
    >
      <SheetBody className="pt-1 pb-6">
        <NicknameForm
          key={current}
          id="complaint-nickname"
          current={current}
          action={current ? "Save" : "Go"}
          onClaim={onClaim}
          onDone={onDone}
        />
      </SheetBody>
    </Sheet>
  );
}

export const NicknameSheet = memo(NicknameSheetComponent);
export default NicknameSheet;

"use client";

import { memo } from "react";

import { NicknameForm } from "@/components/NicknameForm";
import { Sheet, SheetBody, SheetTitle } from "@/components/Sheet";

function NicknameSheetComponent({
  open,
  onClose,
  onClaim,
  onDone,
}: {
  open: boolean;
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
          title="Who is complaining?"
          subtitle="Pick a nickname. It goes on your certificate."
        />
      }
    >
      <SheetBody className="pt-1 pb-6">
        <NicknameForm
          id="complaint-nickname"
          current={null}
          action="File it"
          onClaim={onClaim}
          onDone={onDone}
        />
      </SheetBody>
    </Sheet>
  );
}

export const NicknameSheet = memo(NicknameSheetComponent);
export default NicknameSheet;

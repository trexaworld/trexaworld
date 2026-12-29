"use client";

import { memo } from "react";

import { useT } from "@/components/LanguageProvider";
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
  const t = useT();
  return (
    <Sheet
      open={open}
      onClose={onClose}
      label={t("Pick a nickname")}
      header={
        <SheetTitle
          title={t("Your nickname")}
          subtitle={t("Pick one to play. Everyone will see it.")}
        />
      }
    >
      <SheetBody className="pt-1 pb-6">
        <NicknameForm
          id="complaint-nickname"
          current={null}
          action={t("Go")}
          onClaim={onClaim}
          onDone={onDone}
        />
      </SheetBody>
    </Sheet>
  );
}

export const NicknameSheet = memo(NicknameSheetComponent);
export default NicknameSheet;

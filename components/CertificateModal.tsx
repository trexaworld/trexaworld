"use client";

import { memo, useEffect, useRef, useState } from "react";
import { Check, Download, Link2, X } from "lucide-react";
import { toast } from "sonner";

import { useT } from "@/components/LanguageProvider";
import { CertificateCard } from "@/components/CertificateCard";
import { XLogo } from "@/components/XLogo";
import { X_HANDLE } from "@/lib/brand";
import {
  complaintSlug,
  formatComplaintNumber,
  type ResolvedComplaint,
} from "@/lib/complaints";
import { postOnX } from "@/lib/share";

const SECONDARY =
  "press flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-full bg-fill text-[15px] font-semibold text-ink hover:bg-fill-strong";

function CertificateModalComponent({
  open,
  complaint,
  rank,
  onClose,
}: {
  open: boolean;
  complaint: ResolvedComplaint;
  rank: number;
  onClose: () => void;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const slug = complaintSlug({
    number: complaint.number,
    countryCode: complaint.country.code,
    reason: complaint.reason.id,
  });

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus({ preventScroll: true });
    // Warm the share image so the X preview and "Save" are instant.
    void fetch(`/api/card/${slug}`, { priority: "low" }).catch(() => undefined);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, slug]);

  const getUrl = () => `${window.location.origin}/c/${slug}`;

  const handlePost = () => {
    const { country, number, note, reason } = complaint;
    const standing =
      rank > 0
        ? `${country.flag} ${t("{country} is #{rank} at complaining to {handle}.", {
            country: country.name,
            rank: String(rank),
            handle: `@${X_HANDLE}`,
          })}`
        : `${country.flag} ${t("{country} is not happy, {handle}.", {
            country: country.name,
            handle: `@${X_HANDLE}`,
          })}`;
    // Some reasons are quotes already.
    const about = note || t(reason.label).replace(/^[“„«"「]|[”“»"」]$/g, "");
    postOnX(
      `${t("I filed complaint {number} about Anthropic.", { number: formatComplaintNumber(number) })}\n“${about}”\n${t("Status: Ignored.")}\n\n${standing}\n\n${t("Where is your country?")}`,
      `/c/${slug}`,
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getUrl());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1_800);
    } catch {
      toast.error(t("Couldn't copy the link."));
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        data-open={open}
        onClick={onClose}
        className="scrim fixed inset-0 z-[60] bg-black/45"
      />
      <div className="pointer-events-none fixed inset-0 z-[60] flex items-center justify-center p-4">
        <div
          ref={dialogRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={t("Your complaint certificate")}
          data-open={open}
          inert={!open}
          className="pop surface outline-none! pointer-events-auto max-h-full w-full max-w-[400px] overflow-y-auto rounded-[34px] p-3"
        >
          <div className="flex items-center justify-between py-1 pr-1 pb-3 pl-3">
            <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
              {t("Your complaint was filed")}
            </p>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("Close")}
              className="press flex h-9 w-9 items-center justify-center rounded-full bg-fill text-sub hover:bg-fill-strong"
            >
              <X className="h-4 w-4" strokeWidth={2.4} />
            </button>
          </div>

          <CertificateCard key={slug} complaint={complaint} animate />

          <button
            type="button"
            onClick={handlePost}
            className="press mt-3 flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-full bg-accent text-[17px] font-semibold text-white hover:bg-accent-hover"
          >
            <XLogo className="h-[18px] w-[18px]" />
            {t("Post it on X")}
          </button>
          <div className="mt-2 flex gap-2">
            <a
              href={`/api/card/${slug}`}
              download={`complaint-${complaint.number}.png`}
              className={SECONDARY}
            >
              <Download className="h-4 w-4" strokeWidth={2.2} />
              {t("Save image")}
            </a>
            <button type="button" onClick={handleCopy} className={SECONDARY}>
              {copied ? (
                <Check className="h-4 w-4" strokeWidth={2.4} />
              ) : (
                <Link2 className="h-4 w-4" strokeWidth={2.2} />
              )}
              {copied ? t("Copied") : t("Copy link")}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

export const CertificateModal = memo(CertificateModalComponent);
export default CertificateModal;

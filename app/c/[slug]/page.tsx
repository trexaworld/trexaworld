import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CertificateCard } from "@/components/CertificateCard";
import { BRAND_NAME } from "@/lib/brand";
import {
  complaintAuthorPrefix,
  formatComplaintNumber,
  parseComplaintSlug,
} from "@/lib/complaints";
import { getComplaintWords } from "@/lib/voteStore";

export async function generateMetadata({
  params,
}: PageProps<"/c/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const complaint = parseComplaintSlug(slug);
  if (!complaint) return { title: BRAND_NAME };

  const { note, name } = await getComplaintWords(complaint);
  const title = `Complaint ${formatComplaintNumber(complaint.number)}: Ignored`;
  const description = `${complaint.country.flag} ${complaintAuthorPrefix(name)} ${complaint.country.name}: ${note ? `“${note}”` : complaint.reason.certificate} File yours.`;
  const image = { url: `/api/card/${slug}`, width: 1200, height: 630, alt: title };
  return {
    title: `${title} · ${BRAND_NAME}`,
    description,
    robots: { index: false },
    openGraph: { type: "website", siteName: BRAND_NAME, title, description, images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

async function Certificate({ params }: PageProps<"/c/[slug]">) {
  const complaint = parseComplaintSlug((await params).slug);
  if (!complaint) notFound();
  const { note, name } = await getComplaintWords(complaint);
  return <CertificateCard complaint={{ ...complaint, note, name }} animate />;
}

export default function ComplaintPage(props: PageProps<"/c/[slug]">) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-5 px-4 py-10">
      <div className="surface w-full max-w-[400px] rounded-[34px] p-3">
        <Suspense fallback={<div className="h-[330px] rounded-[22px] bg-fill" />}>
          <Certificate {...props} />
        </Suspense>
        <Link
          href="/"
          className="press mt-3 flex min-h-[52px] items-center justify-center rounded-full bg-accent text-[17px] font-semibold text-white hover:bg-accent-hover"
        >
          File your own complaint
        </Link>
      </div>
    </main>
  );
}

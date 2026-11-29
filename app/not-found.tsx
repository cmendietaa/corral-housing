import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/brand/page-shell";
import { EmptyLot } from "@/components/brand/motifs";

export const metadata: Metadata = { title: "Not found · Corral", robots: { index: false } };

/** Any address Corral doesn't know: an empty lot, and two ways back. */
export default function NotFound() {
  return (
    <PageShell>
      <div className="mx-auto flex max-w-lg flex-col items-center px-2 pt-4 text-center">
        <div className="h-[150px] w-[260px] overflow-hidden rounded-[26px]">
          <EmptyLot />
        </div>
        <h1 className="mt-6 font-display text-[28px] leading-tight text-tar">Nothing on this lot</h1>
        <p className="mt-2 text-stone-800">This page doesn&apos;t exist, or it moved.</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link href="/demo" className="inline-flex h-11 items-center rounded-full bg-tar px-5 font-display text-[16px] text-shell hover:bg-tar/90">
            Try the demo board
          </Link>
          <Link href="/" className="inline-flex h-11 items-center rounded-full px-4 font-semibold text-sea-700 underline underline-offset-4">
            Back to the start
          </Link>
        </div>
      </div>
    </PageShell>
  );
}

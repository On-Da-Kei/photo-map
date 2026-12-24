import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/current";
import { listUnlocated } from "@/lib/photos/repo";
import { UnlocatedList } from "@/components/photo/UnlocatedList";
import { DemoUnlocated } from "@/components/demo/DemoUnlocated";
import { IS_DEMO } from "@/lib/demo/flag";

async function Unlocated() {
  if (!(await getSession())) redirect("/login");
  return <UnlocatedList initial={await listUnlocated()} />;
}

export default function UnlocatedPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-5 pt-[max(env(safe-area-inset-top),16px)] pb-16">
      <Link href="/" className="text-sm underline underline-offset-4">地図にもどる</Link>
      <h1 className="mt-2 text-2xl font-bold">場所が未設定の写真</h1>
      <p className="mb-6 text-sm">写真をえらんで、撮った場所を地図でタップしてください。</p>
      <Suspense fallback={<p className="dot text-sm">読みこみ中…</p>}>
        {IS_DEMO ? <DemoUnlocated /> : <Unlocated />}
      </Suspense>
    </main>
  );
}

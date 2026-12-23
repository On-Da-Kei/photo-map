import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/current";
import { countStats } from "@/lib/photos/repo";
import { JapanMap } from "@/components/map/JapanMap";
import { DemoHome } from "@/components/demo/DemoHome";
import { IS_DEMO } from "@/lib/demo/flag";

async function MapWithStats() {
  if (!(await getSession())) redirect("/login");
  return <JapanMap stats={await countStats()} />;
}

export default function Home() {
  if (IS_DEMO) {
    // デモ版：DB を読まず、ブラウザ内の写真で地図を出す（useSearchParams のため Suspense で包む）
    return (
      <Suspense fallback={<p className="dot p-6 text-sm">地図をひらいています…</p>}>
        <DemoHome />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={<p className="dot p-6 text-sm">地図をひらいています…</p>}>
      <MapWithStats />
    </Suspense>
  );
}

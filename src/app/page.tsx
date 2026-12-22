import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/current";
import { countStats } from "@/lib/photos/repo";
import { JapanMap } from "@/components/map/JapanMap";

async function MapWithStats() {
  if (!(await getSession())) redirect("/login");
  return <JapanMap stats={await countStats()} />;
}

export default function Home() {
  return (
    <Suspense fallback={<p className="dot p-6 text-sm">地図をひらいています…</p>}>
      <MapWithStats />
    </Suspense>
  );
}

import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth/current";
import { getMunicipality, listByCity } from "@/lib/photos/repo";
import { Album } from "@/components/photo/Album";
import { DemoCity } from "@/components/demo/DemoCity";
import { IS_DEMO } from "@/lib/demo/flag";

async function CityAlbum({ params }: { params: Promise<{ code: string }> }) {
  if (!(await getSession())) redirect("/login");
  const { code } = await params;
  if (!/^\d{5}$/.test(code)) notFound();
  const [city, photos] = await Promise.all([getMunicipality(code), listByCity(code)]);
  if (!city) notFound();
  return (
    <main className="mx-auto w-full max-w-2xl px-5 pt-[max(env(safe-area-inset-top),16px)] pb-16">
      <Link href={`/?pref=${city.prefCode}`} className="text-sm underline underline-offset-4">{city.prefName}の地図にもどる</Link>
      <h1 className="mt-2 text-2xl font-bold">{city.cityName}</h1>
      <p className="dot mb-6 text-sm">{city.prefName}　{photos.length}枚</p>
      {photos.length ? <Album photos={photos} /> : <p className="text-sm">この市区町村の写真はまだありません。</p>}
    </main>
  );
}

async function DemoCityFromParams({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^\d{5}$/.test(code)) notFound();
  return <DemoCity code={code} />;
}

export default function CityPage(props: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<p className="dot p-6 text-sm">アルバムをひらいています…</p>}>
      {IS_DEMO ? <DemoCityFromParams params={props.params} /> : <CityAlbum params={props.params} />}
    </Suspense>
  );
}

import { getSession } from "@/lib/auth/current";
export default async function Home() {
  const s = await getSession();
  return <main className="p-6">ようこそ {s?.name}</main>;
}

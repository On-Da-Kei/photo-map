import { Suspense } from "react";
import { notFound } from "next/navigation";
import { IS_DEMO } from "@/lib/demo/flag";
import { LoginForm } from "./LoginForm";

async function FormWithNext({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/" } = await searchParams;
  return <LoginForm next={next} />;
}

export default function LoginPage(props: { searchParams: Promise<{ next?: string }> }) {
  if (IS_DEMO) notFound(); // デモ版にログインはない
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <h1 className="dot text-3xl text-ink">平成フォトマップ</h1>
      <Suspense fallback={<LoginForm next="/" />}>
        <FormWithNext searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

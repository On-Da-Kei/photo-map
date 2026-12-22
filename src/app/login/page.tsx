import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next = "/" } = await searchParams;
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-6">
      <h1 className="stamp-font text-3xl tracking-widest text-[var(--stamp)]">平成フォトマップ</h1>
      <LoginForm next={next} />
    </main>
  );
}

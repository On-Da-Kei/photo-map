// アプリアイコン: アルバムのビニール色の地に、白いプリントとオレンジの日付スタンプ
export function AppIcon({ size }: { size: number }) {
  const u = size / 100;
  return (
    <div style={{ width: size, height: size, background: "#dde6e1", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{
        width: 64 * u, height: 54 * u, background: "#fbfaf6", border: `${3 * u}px solid #1f2a44`,
        display: "flex", alignItems: "flex-end", justifyContent: "flex-end", padding: 6 * u, transform: "rotate(-6deg)",
      }}>
        <div style={{ width: 26 * u, height: 7 * u, background: "#ff8a1f", borderRadius: 2 * u }} />
      </div>
    </div>
  );
}

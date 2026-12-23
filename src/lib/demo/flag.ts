/** ビルド時に NEXT_PUBLIC_DEMO=1 を指定するとゲスト用デモ版になる（未設定なら家族用） */
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

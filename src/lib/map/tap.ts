/**
 * 地図で県を押したときに開く県。null なら何もしない。
 * 県を選んでいる間も、グレーのほかの県を押せば全国に戻らずに切り替える。
 * 選んでいる県は市区町村が上に重なっているので、県そのものの押下は無視する。
 */
export function prefTapTarget(tapped: string, selected: string | null): string | null {
  return tapped === selected ? null : tapped;
}

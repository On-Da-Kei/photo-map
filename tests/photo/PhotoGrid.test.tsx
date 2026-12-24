// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

afterEach(cleanup);
import { PhotoGrid, groupByMonth } from "@/components/photo/PhotoGrid";
import type { PhotoDTO } from "@/lib/photos/repo";

const photo = (id: string, takenAt: string): PhotoDTO => ({
  id, takenAt, userName: "おっと", filter: "compact", lat: null, lng: null, prefCode: null, cityCode: null,
  cityName: null, prefName: null, videoUrl: null, durationMs: null, imageUrl: `/api/photos/${id}/image`, originalUrl: `/api/photos/${id}/image?v=original`,
});

const photos = [photo("a", "2026-12-20T01:00:00Z"), photo("b", "2026-11-03T01:00:00Z"), photo("c", "2026-12-01T01:00:00Z")];

test("月ごとの見出しが新しい順に並ぶ", () => {
  render(<PhotoGrid photos={photos} onSelect={() => {}} />);
  expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["2026年12月", "2026年11月"]);
});

test("月の境目はローカル時刻（日本時間 12/1 0:30 は 12月）", () => {
  expect(groupByMonth([photo("x", "2026-11-30T15:30:00Z")])[0].label).toBe("2026年12月");
});

test("写真をクリックすると onSelect に渡る", () => {
  const onSelect = vi.fn();
  render(<PhotoGrid photos={photos} onSelect={onSelect} />);
  fireEvent.click(screen.getAllByRole("button")[0]);
  expect(onSelect).toHaveBeenCalledWith(photos[0]);
});

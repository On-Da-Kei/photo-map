import { afterEach, expect, test, vi } from "vitest";
import { loadTopo } from "@/components/map/useTopo";

afterEach(() => vi.unstubAllGlobals());

test("取得に失敗した地図ファイルは覚えておかず、次はもう一度取りに行く", async () => {
  const topo = { type: "Topology", arcs: [], objects: { cities: { type: "GeometryCollection", geometries: [] } } };
  const fetchMock = vi.fn()
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(new Response(JSON.stringify(topo)));
  vi.stubGlobal("fetch", fetchMock);
  await expect(loadTopo("99", "cities")).rejects.toThrow();
  expect((await loadTopo("99", "cities")).features).toEqual([]);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

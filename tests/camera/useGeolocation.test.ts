// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useGeolocation } from "@/components/camera/useGeolocation";

afterEach(() => vi.unstubAllGlobals());

function stubGeo(impl: (ok: PositionCallback, err: PositionErrorCallback) => void) {
  Object.defineProperty(globalThis.navigator, "geolocation", {
    configurable: true,
    value: { watchPosition: vi.fn((ok, err) => { impl(ok, err); return 1; }), clearWatch: vi.fn() },
  });
}

test("拒否されたら status は denied、coords は null", async () => {
  stubGeo((_ok, err) => err({ code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: "" } as GeolocationPositionError));
  const { result } = renderHook(() => useGeolocation());
  await waitFor(() => expect(result.current.status).toBe("denied"));
  expect(result.current.coords).toBeNull();
});

test("取れたら ok と座標", async () => {
  stubGeo((ok) => ok({ coords: { latitude: 35.1, longitude: 139.2, accuracy: 10 } } as GeolocationPosition));
  const { result } = renderHook(() => useGeolocation());
  await waitFor(() => expect(result.current.status).toBe("ok"));
  expect(result.current.coords).toEqual({ lat: 35.1, lng: 139.2 });
});

test("タイムアウトは unavailable（一度取れた座標は残す）", async () => {
  let cb: { ok?: PositionCallback; err?: PositionErrorCallback } = {};
  stubGeo((ok, err) => { cb = { ok, err }; });
  const { result } = renderHook(() => useGeolocation());
  cb.ok!({ coords: { latitude: 35, longitude: 139, accuracy: 10 } } as GeolocationPosition);
  await waitFor(() => expect(result.current.status).toBe("ok"));
  cb.err!({ code: 3, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: "" } as GeolocationPositionError);
  await waitFor(() => expect(result.current.status).toBe("unavailable"));
  expect(result.current.coords).toEqual({ lat: 35, lng: 139 });
});

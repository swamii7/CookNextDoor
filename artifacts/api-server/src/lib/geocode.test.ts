import { beforeEach, afterEach, vi, describe, it, expect } from "vitest";
import { areaLabelFromAddress } from "./geocode";

describe("areaLabelFromAddress", () => {
  it("joins area and city", () => {
    expect(areaLabelFromAddress({ suburb: "Dadar West", city: "Mumbai" })).toBe("Dadar West, Mumbai");
  });
  it("falls back through area fields and drops duplicates", () => {
    expect(areaLabelFromAddress({ town: "Panvel", county: "Raigad" })).toBe("Panvel, Raigad");
    expect(areaLabelFromAddress({ city: "Mumbai" })).toBe("Mumbai");
    expect(areaLabelFromAddress({ town: "Panvel" })).toBe("Panvel");
  });
  it("prefers a locality over a municipal ward", () => {
    expect(areaLabelFromAddress({ suburb: "F/N Ward", residential: "Dadar Parsi Colony", city: "Mumbai" })).toBe("Dadar Parsi Colony, Mumbai");
    expect(areaLabelFromAddress({ suburb: "F/N Ward", city: "Mumbai" })).toBe("F/N Ward, Mumbai");
  });
  it("returns null when nothing usable is named", () => {
    expect(areaLabelFromAddress(undefined)).toBeNull();
    expect(areaLabelFromAddress({})).toBeNull();
  });
});

describe('shared Nominatim queue', () => {
  const fetchMock = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] });
    vi.stubGlobal('fetch', fetchMock.mockReset().mockImplementation(async () => Response.json([])));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('spaces search and reverse starts by 1100ms and identifies both', async () => {
    const { geocodeSearch, geocodeReverse } = await import('./geocode');
    fetchMock.mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(Response.json({ address: {} }));
    const all = Promise.all([geocodeSearch('Panvel'), geocodeReverse(19, 73), geocodeSearch('Dadar')]);
    for (const count of [1, 2]) {
      await vi.advanceTimersByTimeAsync(1099);
      expect(fetchMock).toHaveBeenCalledTimes(count);
      await vi.advanceTimersByTimeAsync(1);
      expect(fetchMock).toHaveBeenCalledTimes(count + 1);
    }
    expect(await all).toEqual([[], null, []]);
    for (const [, options] of fetchMock.mock.calls) {
      expect(options?.headers).toMatchObject({ 'User-Agent': 'CookNextDoor/1.0 (+https://cooknextdoor.ai)', Referer: 'https://cooknextdoor.ai' });
    }
  });

  it('coalesces normalized and rounded keys and lets cached empty results skip the queue', async () => {
    const { geocodeSearch, geocodeReverse } = await import('./geocode');
    fetchMock.mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce(Response.json({address:{town:'Panvel'}}));
    const first = geocodeSearch(' Panvel ');
    expect(geocodeSearch('panvel')).toBe(first);
    const pair = Promise.all([geocodeReverse(19,73), geocodeReverse(19.0001,73)]);
    await first;
    expect(await geocodeSearch('PANVEL')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1100);
    expect(await pair).toEqual([{label:'Panvel',lat:19,lng:73},{label:'Panvel',lat:19.0001,lng:73}]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not cache errors or block later requests after a failure', async () => {
    const { geocodeSearch, geocodeReverse } = await import('./geocode');
    fetchMock.mockResolvedValueOnce(new Response(null, {status:429}));
    await expect(geocodeSearch('Panvel')).rejects.toThrow('429');
    const retry = geocodeSearch('Panvel');
    await vi.advanceTimersByTimeAsync(1100);
    expect(await retry).toEqual([]);
    fetchMock.mockResolvedValueOnce(Response.json({error:'failed'})).mockResolvedValueOnce(Response.json({address:{}}));
    const failure = expect(geocodeReverse(19,73)).rejects.toThrow('error response');
    await vi.advanceTimersByTimeAsync(1100);
    await failure;
    const again = geocodeReverse(19,73);
    await vi.advanceTimersByTimeAsync(1100);
    expect(await again).toBeNull();
    expect(await geocodeReverse(19,73)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('rejects excess work immediately and never dispatches expired requests behind a slow lookup', async () => {
    const { geocodeSearch } = await import('./geocode');
    let finish!: (response: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve; }));
    const first = geocodeSearch('slow');
    const waiting = Promise.allSettled(Array.from({length:7}, (_, i) => geocodeSearch(`place${i}`)));
    await expect(geocodeSearch('overflow')).rejects.toThrow('queue');
    await vi.advanceTimersByTimeAsync(8000);
    expect((await waiting).every(r => r.status === 'rejected')).toBe(true);
    finish(Response.json([]));
    await first;
    await vi.advanceTimersByTimeAsync(10000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

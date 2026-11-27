import { describe, it, expect, vi, afterEach } from "vitest";
vi.mock("../../../../lib/api-client-react/src/index",()=>({batchKitchenAvailability:vi.fn(async({ids}:{ids:string})=>ids.split(",").map(id=>({chefId:Number(id)})))}));
import { batchKitchenAvailability } from "../../../../lib/api-client-react/src/index";
import { fetchKitchenBatch } from "../../../cooknextdoor/src/lib/kitchen-batch";
afterEach(()=>{vi.clearAllMocks();vi.useRealTimers();});
describe("availability network batching",()=>{
  it("uses two bounded HTTP calls for 75 distinct kitchens and deduplicates repeated cards",async()=>{
    vi.useFakeTimers();
    const promises=Array.from({length:150},(_,i)=>fetchKitchenBatch(i%75+1));
    await vi.advanceTimersByTimeAsync(20);
    const result=await Promise.all(promises);
    expect(result).toHaveLength(150);
    expect(batchKitchenAvailability).toHaveBeenCalledTimes(2);
    expect(vi.mocked(batchKitchenAvailability).mock.calls.map(c=>c[0].ids.split(",").length)).toEqual([50,25]);
    expect(result[0].chefId).toBe(1);expect(result[149].chefId).toBe(75);
  });
});

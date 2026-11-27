import { describe, expect, it } from "vitest";
import { CreateCommunityPostBody } from "@workspace/api-zod";

describe("community allergen input contract", () => {
  it("accepts both standard and custom allergens", () => {
    const allergens = ["Peanuts", "Milk / dairy", "Celery"];
    expect(CreateCommunityPostBody.parse({ title: "Extra dal", allergens }).allergens).toEqual(allergens);
  });
  it("keeps older clients and unknown allergen information valid", () => {
    expect(CreateCommunityPostBody.safeParse({ title: "Extra dal" }).success).toBe(true);
    expect(CreateCommunityPostBody.parse({ title: "Extra dal", allergens: [] }).allergens).toEqual([]);
  });
  it("rejects oversized, malformed and non-string declarations", () => {
    for (const allergens of [null, "Peanuts", [23], [""], ["x".repeat(81)], Array(31).fill("Milk")]) {
      expect(CreateCommunityPostBody.safeParse({ title: "Extra dal", allergens }).success).toBe(false);
    }
  });
});

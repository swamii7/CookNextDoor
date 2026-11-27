import { describe, it, expect } from "vitest";
import { matchesPhotoType } from "./dish-upload";
import { CreateDishBody, UpdateDishBody, RequestDishUploadUrlBody } from "@workspace/api-zod";

describe("dish photos and details", () => {
  it("checks file signatures instead of trusting a declared MIME type", () => {
    expect(matchesPhotoType(Buffer.from([255,216,255,224]), "image/jpeg")).toBe(true);
    expect(matchesPhotoType(Buffer.from([137,80,78,71,13,10,26,10]), "image/png")).toBe(true);
    expect(matchesPhotoType(Buffer.from("RIFFabcdWEBP"), "image/webp")).toBe(true);
    expect(matchesPhotoType(Buffer.from("<script>alert(1)</script>"), "image/jpeg")).toBe(false);
    expect(matchesPhotoType(Buffer.from("<svg></svg>"), "image/svg+xml")).toBe(false);
  });
  it("bounds upload sizes and allowed formats", () => {
    const input = { name: "dish.png", contentType: "image/png", size: 100 };
    expect(RequestDishUploadUrlBody.safeParse(input).success).toBe(true);
    for (const change of [{ size: 0 }, { size: 5242881 }, { contentType: "image/svg+xml" }]) {
      expect(RequestDishUploadUrlBody.safeParse({ ...input, ...change }).success).toBe(false);
    }
  });
  it("accepts details on creation and supports clearing fields on edit", () => {
    const input = { chefId: 1, name: "Test", price: 50, cuisine: "Indian", spiceLevel: "Mild", quantityAvailable: 2,
      preparationMinutes: 30, portionSize: "Serves 2\n500 g with two rotis", allergens: ["Milk"] };
    expect(CreateDishBody.safeParse(input).success).toBe(true);
    expect(UpdateDishBody.safeParse({ preparationMinutes: null, portionSize: null, allergens: [] }).success).toBe(true);
    for (const preparationMinutes of [0, -1, 1.5, 1441]) {
      expect(UpdateDishBody.safeParse({ preparationMinutes }).success).toBe(false);
    }
    expect(UpdateDishBody.safeParse({ portionSize: "a".repeat(1001) }).success).toBe(false);
  });
});

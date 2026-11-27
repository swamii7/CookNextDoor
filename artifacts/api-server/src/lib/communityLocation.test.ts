import { describe, expect, it } from "vitest";
import { coarsenCommunityLocation } from "./communityLocation";
import { serializePost } from "../routes/community";

describe("coarsenCommunityLocation", () => {
  it("removes precise GPS detail from public community coordinates", () => {
    expect(coarsenCommunityLocation(44.977753, -93.265011)).toEqual({
      lat: 44.98,
      lng: -93.27,
    });
  });

  it("is idempotent so stored public coordinates are not repeatedly shifted", () => {
    const publicLocation = coarsenCommunityLocation(44.977753, -93.265011);
    expect(
      coarsenCommunityLocation(publicLocation.lat, publicLocation.lng),
    ).toEqual(publicLocation);
  });

  it("omits an incomplete coordinate pair", () => {
    expect(coarsenCommunityLocation(44.977753, null)).toEqual({
      lat: null,
      lng: null,
    });
  });

  it("never includes a raw coordinate in the public API shape", () => {
    const response = serializePost(
      {
        id: 41,
        clerkUserId: "test-user",
        posterName: "A neighbor",
        title: "Extra soup",
        description: "",
        allergens: ["Peanuts", "Milk / dairy"],
        servings: 2,
        area: "Southside",
        pickupNote: "",
        lat: 44.977753,
        lng: -93.265011,
        status: "available",
        readyAt: null,
        endsAt: null,
        createdAt: new Date("2026-08-19T12:00:00.000Z"),
      },
      null,
    );

    expect(response.lat).toBe(44.98);
    expect(response.allergens).toEqual(["Peanuts", "Milk / dairy"]);
    expect(response.lng).toBe(-93.27);
    expect(response.lat).not.toBe(44.977753);
    expect(response.lng).not.toBe(-93.265011);
  });
});
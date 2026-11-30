import { describe, expect, it } from "vitest";
import { MISSING_THRESHOLD, shouldRejectMissingTweet } from "../ghostwriting";

describe("shouldRejectMissingTweet", () => {
  it("rejects regular clips once the tweet is missing MISSING_THRESHOLD times in a row", () => {
    expect(shouldRejectMissingTweet({ ghostwritten: false, missingCount: 1 })).toBe(false);
    expect(shouldRejectMissingTweet({ ghostwritten: false, missingCount: MISSING_THRESHOLD - 1 })).toBe(false);
    expect(shouldRejectMissingTweet({ ghostwritten: false, missingCount: MISSING_THRESHOLD })).toBe(true);
  });

  it("never rejects ghostwritten clips, however long the tweet stays missing", () => {
    for (const missingCount of [1, MISSING_THRESHOLD, MISSING_THRESHOLD + 10, 1000]) {
      expect(shouldRejectMissingTweet({ ghostwritten: true, missingCount })).toBe(false);
    }
  });
});

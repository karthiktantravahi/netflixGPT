import { describe, it, expect } from "vitest";
import { validateRecommendations } from "../../server/routes/ai.js";

describe("AI Response Parsing and Validation (validateRecommendations)", () => {
  it("sanitizes and returns well-formed recommendation objects", () => {
    const rawData = [
      {
        title: "Interstellar",
        year: "2014",
        reason: "Epic sci-fi journey with emotional time-dilation mechanics.",
        moodTags: ["Mind-Bending", "Emotional", "Sci-Fi"],
        genre: "Sci-Fi",
        matchExplanation: "Matches request for deep space paradoxes.",
      },
      {
        title: "Shutter Island",
        year: "2010",
        reason: "Atmospheric thriller with an unforgettable psychological climax.",
        moodTags: ["Dark & Gritty", "Shocking Twist"],
        genre: "Mystery",
        matchExplanation: "Features high-suspense psychological tension.",
      },
    ];

    const result = validateRecommendations(rawData);
    expect(result).toHaveLength(2);
    expect(result[0].title).toBe("Interstellar");
    expect(result[0].year).toBe("2014");
    expect(result[0].moodTags).toEqual(["Mind-Bending", "Emotional", "Sci-Fi"]);
    expect(result[1].genre).toBe("Mystery");
  });

  it("filters out invalid entries without title or corrupt items", () => {
    const corruptData = [
      null,
      undefined,
      "Not an object",
      { title: "" }, // Empty title
      { title: "   " }, // Whitespace title
      { title: "Inception", year: 2010 }, // Valid
    ];

    const result = validateRecommendations(corruptData);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Inception");
    expect(result[0].year).toBe("2010");
  });

  it("gracefully handles invalid non-array inputs", () => {
    expect(validateRecommendations(null)).toEqual([]);
    expect(validateRecommendations(undefined)).toEqual([]);
    expect(validateRecommendations("Some string")).toEqual([]);
    expect(validateRecommendations({ key: "value" })).toEqual([]);
  });

  it("provides fallback values when fields are missing", () => {
    const missingFields = [
      {
        title: "The Prestige",
      },
    ];

    const result = validateRecommendations(missingFields);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("The Prestige");
    expect(result[0].year).toBe("");
    expect(result[0].reason).toBe("Recommended based on your discovery query.");
    expect(result[0].moodTags).toEqual([]);
    expect(result[0].genre).toBe("Film");
  });
});

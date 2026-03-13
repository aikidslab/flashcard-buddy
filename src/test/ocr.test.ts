import { describe, expect, it } from "vitest";
import { mergeFlashCards } from "@/lib/flashcard-store";
import { parseVocabulary } from "@/lib/ocr";
import { splitMeanings } from "@/lib/vocabulary";

describe("splitMeanings", () => {
  it("parses numbered and comma-separated meanings without duplication", () => {
    expect(splitMeanings("1. 선장 2. 주장, 우두머리\n우두머리")).toEqual([
      "선장",
      "주장",
      "우두머리",
    ]);
  });
});

describe("parseVocabulary", () => {
  it("merges duplicate words and keeps every meaning", () => {
    const raw = [
      "OCR 결과:",
      "```json",
      JSON.stringify([
        { english: "captain", meanings: ["선장", "주장"] },
        { english: "captain", korean: "우두머리, 지휘자" },
        { english: "solar", korean: "태양의" },
      ]),
      "```",
    ].join("\n");

    const cards = parseVocabulary(raw);
    const captain = cards.find((card) => card.english === "captain");

    expect(cards).toHaveLength(2);
    expect(captain?.meanings).toEqual(["선장", "주장", "우두머리", "지휘자"]);
    expect(captain?.korean).toBe("선장, 주장, 우두머리, 지휘자");
  });
});

describe("mergeFlashCards", () => {
  it("migrates legacy korean strings and combines study stats", () => {
    const cards = mergeFlashCards([
      {
        id: "a",
        english: "bank",
        korean: "은행, 둑",
        createdAt: 10,
        correctCount: 1,
        incorrectCount: 2,
        masteryLevel: "learning",
      },
      {
        id: "b",
        english: "bank",
        meanings: ["제방", "강둑"],
        createdAt: 20,
        correctCount: 3,
        incorrectCount: 0,
        masteryLevel: "mastered",
      },
    ]);

    expect(cards).toHaveLength(1);
    expect(cards[0].meanings).toEqual(["은행", "둑", "제방", "강둑"]);
    expect(cards[0].correctCount).toBe(4);
    expect(cards[0].incorrectCount).toBe(2);
    expect(cards[0].masteryLevel).toBe("learning");
    expect(cards[0].createdAt).toBe(10);
  });
});

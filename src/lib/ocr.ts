import Tesseract from "tesseract.js";
import type { FlashCard } from "./flashcard-store";
import { generateId } from "./flashcard-store";

export async function extractTextFromImage(
  imageFile: File | string,
  onProgress?: (progress: number) => void
): Promise<string> {
  const result = await Tesseract.recognize(imageFile, "kor+eng", {
    logger: (m) => {
      if (m.status === "recognizing text" && onProgress) {
        onProgress(Math.round(m.progress * 100));
      }
    },
  });
  return result.data.text;
}

export function parseVocabulary(text: string): FlashCard[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const cards: FlashCard[] = [];
  const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF]+/;
  const englishRegex = /[a-zA-Z]{2,}/;

  for (const line of lines) {
    const hasKorean = koreanRegex.test(line);
    const hasEnglish = englishRegex.test(line);

    if (hasKorean && hasEnglish) {
      // Try common separators: tab, |, -, :, multiple spaces
      const parts = line.split(/[\t|:\-—–]|[ ]{2,}/);

      if (parts.length >= 2) {
        let korean = "";
        let english = "";

        for (const part of parts) {
          const trimmed = part.trim();
          if (!trimmed) continue;
          if (koreanRegex.test(trimmed) && !korean) {
            korean = trimmed;
          } else if (englishRegex.test(trimmed) && !english) {
            english = trimmed;
          }
        }

        if (korean && english) {
          cards.push({
            id: generateId(),
            korean,
            english,
            createdAt: Date.now(),
          });
        }
      }
    }
  }

  return cards;
}

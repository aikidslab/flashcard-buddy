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

const koreanRegex = /[\uAC00-\uD7AF\u1100-\u11FF]/;
const englishWordRegex = /^[a-zA-Z][a-zA-Z\-']{1,}$/;
// Pronunciation: starts with [ or contains only phonetic chars
const pronunciationRegex = /^\[.+\]$/;
// Example sentence: starts with capital letter followed by words (English sentence)
const exampleSentenceRegex = /^[A-Z][a-z].*[.!?]$/;
// Number badge prefix like "0201", "0202"
const numberBadgeRegex = /^\d{3,4}\s+/;
// Korean meaning line: contains Korean and possibly numbers (1 뜻 2 뜻 format)
const koreanMeaningRegex = /[\uAC00-\uD7AF]{2,}/;
// English-only sentence line (for filtering out example sentences)
const fullEnglishSentenceRegex = /^[A-Z][a-zA-Z\s,.'!?]+[.!?]$/;

function isExampleSentence(line: string): boolean {
  // Long lines with mixed content or example sentence patterns
  if (line.length > 40) return true;
  if (fullEnglishSentenceRegex.test(line.trim())) return true;
  // Contains Korean sentence endings
  if (/[다습니까요]$/.test(line.trim())) return true;
  return false;
}

function isPronunciation(line: string): boolean {
  return pronunciationRegex.test(line.trim()) || /^\[.{2,12}\]/.test(line.trim());
}

function extractKoreanMeaning(line: string): string {
  // Remove leading numbers like "1", "2", "명" "동" "형" "부" type labels
  // Remove square brackets with part-of-speech markers
  let cleaned = line
    .replace(/\[[\uAC00-\uD7AF]+\]/g, "") // [명] [동] etc
    .replace(/^[\d\s]+/, "") // leading numbers
    .replace(/\d+\s+(?=[가-힣])/g, " ") // "1 뜻 2 뜻" → remove numbering
    .replace(/[@®©™⊕⊖]/g, "")
    .trim();

  // Extract only Korean portion (remove English annotation if mixed)
  // Keep Korean words, spaces, commas, parentheses
  const koreanParts: string[] = [];
  const segments = cleaned.split(/\s+/);
  for (const seg of segments) {
    if (koreanRegex.test(seg)) {
      koreanParts.push(seg.replace(/[^가-힣,·()\s]/g, "").trim());
    }
  }
  const result = koreanParts.filter(Boolean).join(" ").trim();
  return result || cleaned;
}

export function parseVocabulary(text: string): FlashCard[] {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const cards: FlashCard[] = [];

  // Strategy 1: Vocabulary-book format (English word + Korean meaning nearby)
  // Detect if text has number badges (0201, 0202...) — structured vocabulary book
  const hasNumberBadges = lines.some((l) => numberBadgeRegex.test(l));

  if (hasNumberBadges) {
    // Parse structured format: "0201 solar" then find Korean meaning on same/next line
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const stripped = line.replace(numberBadgeRegex, "").trim();

      // Check if this looks like a vocabulary word (single English word)
      const firstToken = stripped.split(/\s+/)[0];
      if (englishWordRegex.test(firstToken) && firstToken.length >= 3) {
        const englishWord = firstToken;

        // Look for Korean meaning: same line after the word, or next 1-2 non-pronunciation lines
        let korean = "";

        // Check rest of current line
        const restOfLine = stripped.slice(englishWord.length).trim();
        if (koreanMeaningRegex.test(restOfLine) && !isExampleSentence(restOfLine)) {
          korean = extractKoreanMeaning(restOfLine);
        }

        // Look ahead in next lines
        if (!korean) {
          for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
            const nextLine = lines[j];
            if (isPronunciation(nextLine)) continue;
            if (isExampleSentence(nextLine)) break;
            if (numberBadgeRegex.test(nextLine)) break;
            if (koreanMeaningRegex.test(nextLine)) {
              korean = extractKoreanMeaning(nextLine);
              break;
            }
          }
        }

        if (englishWord && korean && korean.length >= 2) {
          cards.push({
            id: generateId(),
            korean,
            english: englishWord,
            createdAt: Date.now(),
            correctCount: 0,
            incorrectCount: 0,
            masteryLevel: "new"
          });
        }
      }
    }
  }

  // Strategy 2: Fallback — simple line-by-line parsing (tab/separator based)
  if (cards.length === 0) {
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const hasKorean = koreanRegex.test(line);
      const hasEnglish = /[a-zA-Z]{2,}/.test(line);

      if (hasKorean && hasEnglish) {
        const parts = line.split(/[\t|:\-—–]|[ ]{2,}/);
        if (parts.length >= 2) {
          let korean = "";
          let english = "";
          for (const part of parts) {
            const trimmed = part.trim();
            if (!trimmed) continue;
            if (koreanRegex.test(trimmed) && !korean) korean = trimmed;
            else if (/[a-zA-Z]{2,}/.test(trimmed) && !english) english = trimmed;
          }
          if (korean && english) {
            cards.push({ 
              id: generateId(), korean, english, createdAt: Date.now(),
              correctCount: 0, incorrectCount: 0, masteryLevel: "new" 
            });
          }
        }
      } else if (!hasKorean && englishWordRegex.test(line.trim())) {
        // Standalone English word — look ahead for Korean
        const englishWord = line.trim();
        for (let j = i + 1; j < Math.min(i + 3, lines.length); j++) {
          if (koreanMeaningRegex.test(lines[j]) && !isExampleSentence(lines[j])) {
            const korean = extractKoreanMeaning(lines[j]);
            if (korean.length >= 2) {
              cards.push({ 
                id: generateId(), korean, english: englishWord, createdAt: Date.now(),
                correctCount: 0, incorrectCount: 0, masteryLevel: "new"
              });
              break;
            }
          }
        }
      }
    }
  }

  // Deduplicate by english word
  const seen = new Set<string>();
  return cards.filter((c) => {
    const key = c.english.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

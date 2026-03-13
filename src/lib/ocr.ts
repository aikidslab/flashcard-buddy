import { getStoredApiKey } from "./api-key";
import { type FlashCard, generateId, mergeFlashCards } from "./flashcard-store";
import {
  formatMeanings,
  mergeVocabularyEntries,
  splitMeanings,
  type VocabularyEntry,
} from "./vocabulary";

interface ImageVariantOptions {
  contrast?: number;
  brightness?: number;
  grayscale?: boolean;
  maxEdge?: number;
  quality?: number;
}

function buildOcrPrompt() {
  return [
    "이미지에서 영어 단어장 형태의 내용을 읽고 영어 표제어와 한국어 뜻만 추출하세요.",
    "표, 2단/다단 레이아웃, 번호가 매겨진 뜻, 줄바꿈된 뜻, 괄호 보충 설명이 섞여 있어도 빠짐없이 읽으세요.",
    "발음기호, 품사 기호, 예문, 페이지 번호, 장식 요소, 챕터 제목은 제외하세요.",
    "같은 영어 단어가 여러 줄이나 여러 칸에 걸쳐 등장하면 한국어 뜻을 모두 합쳐 하나의 항목으로 만드세요.",
    "한국어 뜻은 누락 없이 meanings 배열에 순서대로 넣고, 중복되는 뜻만 제거하세요.",
    "반환 형식은 오직 JSON 배열만 허용됩니다.",
    '[{"english":"word","meanings":["뜻1","뜻2"]}]',
  ].join(" ");
}

function extractJsonArray(text: string): string {
  const withoutCodeFence = text
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  if (withoutCodeFence.startsWith("[")) {
    return withoutCodeFence;
  }

  const start = withoutCodeFence.indexOf("[");
  const end = withoutCodeFence.lastIndexOf("]");

  if (start !== -1 && end !== -1 && end > start) {
    return withoutCodeFence.slice(start, end + 1);
  }

  return withoutCodeFence;
}

function sanitizeOpenAiResponse(response: unknown): VocabularyEntry[] {
  if (!Array.isArray(response)) return [];

  return mergeVocabularyEntries(
    response
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const record = item as Record<string, unknown>;

        const english =
          typeof record.english === "string"
            ? record.english
            : typeof record.word === "string"
              ? record.word
              : "";

        const meanings =
          Array.isArray(record.meanings) || typeof record.meanings === "string"
            ? record.meanings
            : typeof record.korean === "string"
              ? record.korean
              : "";

        return { english, meanings: splitMeanings(meanings) };
      })
      .filter(Boolean) as VocabularyEntry[],
  );
}

async function imageToBase64(
  file: File | string,
  {
    brightness = 1,
    contrast = 1,
    grayscale = false,
    maxEdge = 2200,
    quality = 0.92,
  }: ImageVariantOptions = {},
): Promise<string> {
  if (typeof file === "string") {
    return file;
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      const img = new Image();

      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;

        const longestEdge = Math.max(width, height);
        const scale = longestEdge > maxEdge ? maxEdge / longestEdge : 1;

        width = Math.round(width * scale);
        height = Math.round(height * scale);

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("이미지 캔버스를 초기화하지 못했습니다."));
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.filter = [
          grayscale ? "grayscale(1)" : "",
          `contrast(${contrast})`,
          `brightness(${brightness})`,
        ]
          .filter(Boolean)
          .join(" ");
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL("image/jpeg", quality));
      };

      img.onerror = reject;
      img.src = event.target?.result as string;
    };

    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function isOcrConfigured(): boolean {
  return Boolean(getStoredApiKey());
}

export async function extractTextFromImage(
  imageFile: File | string,
  onProgress?: (progress: number) => void,
): Promise<string> {
  const apiKey = getStoredApiKey();

  if (!apiKey) {
    throw new Error(
      "OpenAI API 키가 없습니다. 키는 기본적으로 이번 브라우저 세션에만 저장됩니다.",
    );
  }

  if (onProgress) onProgress(10);

  const [originalImage, enhancedImage] = await Promise.all([
    imageToBase64(imageFile, { maxEdge: 2400, quality: 0.95 }),
    imageToBase64(imageFile, {
      maxEdge: 2400,
      quality: 0.92,
      grayscale: true,
      contrast: 1.2,
      brightness: 1.05,
    }),
  ]);

  if (onProgress) onProgress(45);

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      temperature: 0,
      max_tokens: 2500,
      messages: [
        {
          role: "system",
          content:
            "You extract bilingual vocabulary pairs from images and respond with JSON only.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: buildOcrPrompt(),
            },
            {
              type: "image_url",
              image_url: {
                url: originalImage,
              },
            },
            {
              type: "image_url",
              image_url: {
                url: enhancedImage,
              },
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error("OpenAI API Error:", errorData);
    throw new Error(`OpenAI API 오류: ${response.status} - 키 권한과 결제를 확인해주세요.`);
  }

  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;

  if (typeof content !== "string" || !content.trim()) {
    throw new Error("OCR 응답이 비어 있습니다.");
  }

  if (onProgress) onProgress(100);

  return content.trim();
}

export function parseVocabulary(text: string): FlashCard[] {
  try {
    const jsonText = extractJsonArray(text);
    const parsed = JSON.parse(jsonText);
    const normalizedEntries = sanitizeOpenAiResponse(parsed);

    if (normalizedEntries.length === 0) return [];

    return mergeFlashCards(
      normalizedEntries.map((entry) => ({
        id: generateId(),
        english: entry.english,
        meanings: entry.meanings,
        korean: formatMeanings(entry.meanings),
        createdAt: Date.now(),
        correctCount: 0,
        incorrectCount: 0,
        masteryLevel: "new" as const,
      })),
    );
  } catch (error) {
    console.error("Failed to parse OCR JSON response", error);
    console.log("Raw text received:", text);
    throw new Error("OCR 결과를 JSON으로 읽지 못했습니다. 리뷰 화면에서 직접 수정해주세요.");
  }
}

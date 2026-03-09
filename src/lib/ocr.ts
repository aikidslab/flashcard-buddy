import type { FlashCard } from "./flashcard-store";
import { generateId } from "./flashcard-store";

function fileToBase64(file: File | string): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof file === "string") {
      resolve(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;
        const MAX_SIZE = 1500;
        
        if (width > height && width > MAX_SIZE) {
          height *= MAX_SIZE / width;
          width = MAX_SIZE;
        } else if (height > MAX_SIZE) {
          width *= MAX_SIZE / height;
          height = MAX_SIZE;
        }
        
        canvas.width = Math.round(width);
        canvas.height = Math.round(height);
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
export async function extractTextFromImage(
  imageFile: File | string,
  onProgress?: (progress: number) => void
): Promise<string> {
  if (onProgress) onProgress(20);

  // 로컬 스토리지에 사용자가 입력한 키가 있는지 먼저 확인
  let apiKey = localStorage.getItem("USER_OPENAI_API_KEY");
  
  // 없다면 기본 환경변수 키 사용 (개발용)
  if (!apiKey) {
    apiKey = import.meta.env.VITE_OPENAI_API_KEY;
  }
  
  if (!apiKey) {
    throw new Error("OpenAI API 키가 설정되지 않았습니다. 'API 설정' 버튼을 눌러 키를 입력해주세요.");
  }

  const base64Image = await fileToBase64(imageFile);
  
  if (onProgress) onProgress(50); // API 요청 중

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "이 이미지에서 영단어와 한글 뜻을 추출해주세요. 발음기호(예: [sóulər]), 영어 예문, 품사 표시(예: [명], [동])는 무시하세요. 핵심 영단어와 한글 뜻을 추출하되, 한글 뜻이 여러 개인 경우(예: 1. 선장 2. 주장) 반드시 쉼표(,)를 사용해 한 줄로 이어서 모두 출력하세요(예: 선장, 주장). 반환 형태는 무조건 추가 텍스트 없이 다음의 순수 JSON 배열 스키마를 따라야 합니다: [{\"english\": \"단어\", \"korean\": \"뜻1, 뜻2\"}]"
            },
            {
              type: "image_url",
              image_url: {
                url: base64Image
              }
            }
          ]
        }
      ],
      max_tokens: 2000
    })
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.error("OpenAI API Error:", errorData);
    throw new Error(`OpenAI API 오류: ${response.status} - 결제나 키 설정을 확인해주세요.`);
  }

  const data = await response.json();
  if (onProgress) onProgress(100);
  
  return data.choices[0].message.content.trim();
}

export function parseVocabulary(text: string): FlashCard[] {
  try {
    // OpenAI가 마크다운 코드블록(```json)을 포함하여 응답할 경우를 대비한 제거 처리
    const cleanText = text.replace(/```json\n?/ig, '').replace(/```\n?/g, '').trim();
    const parsed = JSON.parse(cleanText);
    
    if (!Array.isArray(parsed)) return [];
    
    const seen = new Set<string>();
    
    return parsed.map(item => {
      if (!item.english || !item.korean) return null;
      
      const key = item.english.toLowerCase().trim();
      if (seen.has(key)) return null;
      seen.add(key);
      
      return {
        id: generateId(),
        english: item.english.trim(),
        korean: item.korean.trim(),
        createdAt: Date.now(),
        correctCount: 0,
        incorrectCount: 0,
        masteryLevel: "new"
      };
    }).filter(Boolean) as FlashCard[];
  } catch (e) {
    console.error("Failed to parse OpenAI JSON response", e);
    console.log("Raw text received:", text);
    throw new Error("API에서 단어를 분석했으나 JSON 형식이 올바르지 않습니다.");
  }
}

import { useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Image as ImageIcon, ArrowLeft, Loader2, Check, X, Plus } from "lucide-react";
import { extractTextFromImage, parseVocabulary } from "@/lib/ocr";
import { saveDeck, generateId, type FlashCard } from "@/lib/flashcard-store";
import BottomNav from "@/components/BottomNav";

interface ProcessingImage {
  id: string;
  file: File;
  url: string;
  progress: number;
  status: "pending" | "processing" | "done" | "error";
}

export default function Capture() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [images, setImages] = useState<ProcessingImage[]>([]);
  const [extractedCards, setExtractedCards] = useState<FlashCard[]>([]);
  const [rawText, setRawText] = useState("");
  const [step, setStep] = useState<"select" | "processing" | "review">("select");
  const [deckName, setDeckName] = useState("");

  const [hasApiKey, setHasApiKey] = useState(() => !!localStorage.getItem("USER_OPENAI_API_KEY"));
  const [showApiSetup, setShowApiSetup] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(localStorage.getItem("USER_OPENAI_API_KEY") || "");

  const handleSaveApiKey = () => {
    if (apiKeyInput.trim()) {
      localStorage.setItem("USER_OPENAI_API_KEY", apiKeyInput.trim());
      setHasApiKey(true);
      setShowApiSetup(false);
    } else {
      localStorage.removeItem("USER_OPENAI_API_KEY");
      setHasApiKey(false);
    }
  };

  const processFiles = useCallback(async (files: File[]) => {
    // Check key before proceeding
    if (!localStorage.getItem("USER_OPENAI_API_KEY") && !import.meta.env.VITE_OPENAI_API_KEY) {
      setShowApiSetup(true);
      alert("먼저 OpenAI API 키를 등록해주세요.");
      return;
    }

    if (files.length === 0) return;

    const newImages: ProcessingImage[] = files.map((file) => ({
      id: generateId(),
      file,
      url: URL.createObjectURL(file),
      progress: 0,
      status: "pending",
    }));

    setImages(prev => [...prev, ...newImages]);
    setStep("processing");

    const allCards: FlashCard[] = [];
    let allRawText = "";

    for (let i = 0; i < newImages.length; i++) {
      const currentId = newImages[i].id;
      setImages((prev) =>
        prev.map((img) => (img.id === currentId ? { ...img, status: "processing" } : img))
      );

      try {
        const text = await extractTextFromImage(newImages[i].file, (progress) => {
          setImages((prev) =>
            prev.map((img) => (img.id === currentId ? { ...img, progress } : img))
          );
        });

        allRawText += (allRawText ? "\n\n" : "") + text;
        const cards = parseVocabulary(text);
        allCards.push(...cards);

        setImages((prev) =>
          prev.map((img) =>
            img.id === currentId ? { ...img, status: "done", progress: 100 } : img
          )
        );
      } catch (e: any) {
        allRawText += (allRawText ? "\n\n" : "") + "오류 발생: " + (e.message || String(e));
        setImages((prev) =>
          prev.map((img) => (img.id === currentId ? { ...img, status: "error" } : img))
        );
      }
    }

    setRawText(prev => prev + (prev && allRawText ? "\n\n" : "") + allRawText);
    setExtractedCards(prev => {
      const combined = [...prev, ...allCards];
      const seen = new Set<string>();
      return combined.filter((c) => {
        const key = c.english.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    });
    setStep("review");
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) processFiles(files);
    // Reset input so same files can be re-selected
    e.target.value = "";
  };

  const handleSave = () => {
    if (extractedCards.length === 0) return;
    const deck = {
      id: generateId(),
      name: deckName || `단어장 ${new Date().toLocaleDateString("ko-KR")}`,
      cards: extractedCards,
      createdAt: Date.now(),
    };
    saveDeck(deck);
    navigate(`/study/${deck.id}`);
  };

  const removeCard = (id: string) => {
    setExtractedCards((prev) => prev.filter((c) => c.id !== id));
  };

  const reset = () => {
    setImages([]);
    setExtractedCards([]);
    setRawText("");
    setStep("select");
    setDeckName("");
  };

  const totalProgress =
    images.length > 0
      ? Math.round(images.reduce((sum, img) => sum + img.progress, 0) / images.length)
      : 0;

  const doneCount = images.filter((img) => img.status === "done").length;

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <div className="px-5 pt-14 pb-3 flex items-center gap-3">
        {step !== "select" && (
          <button onClick={reset} className="p-1 -ml-1">
            <ArrowLeft size={24} />
          </button>
        )}
        <h1 className="text-3xl font-bold tracking-tight">
          {step === "select" && "촬영"}
          {step === "processing" && "분석 중..."}
          {step === "review" && "단어 확인"}
        </h1>
      </div>

      {/* SELECT STEP */}
      {step === "select" && (
        <div className="px-5 mt-8 space-y-4">
          <div className="flex items-center justify-between mb-4">
            <p className="text-muted-foreground text-sm">
              단어장 사진을 여러 장 선택하거나 카메라로 촬영하세요.
            </p>
            <button 
              onClick={() => setShowApiSetup(!showApiSetup)}
              className={`text-xs px-3 py-1.5 rounded-full font-medium transition-colors ${hasApiKey ? 'bg-secondary text-muted-foreground' : 'bg-destructive/10 text-destructive'}`}
            >
              {hasApiKey ? "⚙️ API 설정" : "⚠️ API 키 등록필요"}
            </button>
          </div>

          {/* API Setup UI */}
          {(showApiSetup || !hasApiKey) && (
            <div className="ios-card p-5 border-2 border-primary/20 bg-primary/5 mb-6">
              <h3 className="font-semibold text-primary mb-2 flex items-center gap-2">
                🤖 OpenAI API 키 설정
              </h3>
              <p className="text-xs text-muted-foreground mb-4 leading-relaxed">
                정확한 단어 인식을 위해 강력한 AI 시각 엔진을 사용합니다. 
                이 키는 <strong className="text-foreground">오직 사용자님의 기기에만 안전하게 저장</strong>되며, 개발자나 타인에게 전송되지 않습니다.
              </p>
              <div className="flex gap-2">
                <input 
                  type="password" 
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="sk-proj-..."
                  className="flex-1 bg-background rounded-lg px-3 py-2 text-sm border outline-none focus:border-primary transition-colors"
                />
                <button 
                  onClick={handleSaveApiKey}
                  className="bg-primary text-primary-foreground px-4 py-2 rounded-lg text-sm font-semibold"
                >
                  저장
                </button>
              </div>
            </div>
          )}
          <button
            onClick={() => cameraInputRef.current?.click()}
            className="w-full ios-card p-5 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center">
              <Camera size={24} className="text-accent" />
            </div>
            <div className="text-left">
              <p className="font-semibold">카메라로 촬영</p>
              <p className="text-muted-foreground text-sm">단어장을 직접 촬영합니다</p>
            </div>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full ios-card p-5 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center">
              <ImageIcon size={24} className="text-primary" />
            </div>
            <div className="text-left">
              <p className="font-semibold">사진 파일 선택</p>
              <p className="text-muted-foreground text-sm">갤러리에서 여러 장 선택 가능</p>
            </div>
          </button>

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleInputChange}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleInputChange}
          />
        </div>
      )}

      {/* PROCESSING STEP */}
      {step === "processing" && (
        <div className="px-5 mt-6 space-y-4">
          <p className="text-muted-foreground text-sm">
            {doneCount} / {images.length}장 처리 중 · 전체 {totalProgress}%
          </p>

          {/* Overall progress bar */}
          <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-all duration-300"
              style={{ width: `${totalProgress}%` }}
            />
          </div>

          {/* Image thumbnails with individual progress */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            {images.map((img, i) => (
              <div key={i} className="ios-card overflow-hidden">
                <div className="relative">
                  <img
                    src={img.url}
                    alt={`이미지 ${i + 1}`}
                    className="w-full h-36 object-cover"
                  />
                  {/* Overlay for status */}
                  <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center">
                    {img.status === "processing" && (
                      <>
                        <Loader2 size={24} className="text-accent animate-spin mb-1" />
                        <span className="text-xs text-white font-medium">{img.progress}%</span>
                      </>
                    )}
                    {img.status === "done" && (
                      <div className="w-8 h-8 rounded-full bg-accent/90 flex items-center justify-center">
                        <Check size={16} className="text-accent-foreground" />
                      </div>
                    )}
                    {img.status === "error" && (
                      <div className="w-8 h-8 rounded-full bg-destructive/90 flex items-center justify-center">
                        <X size={16} className="text-white" />
                      </div>
                    )}
                    {img.status === "pending" && (
                      <span className="text-xs text-white/60">대기 중</span>
                    )}
                  </div>
                </div>
                <div className="p-2">
                  <div className="w-full h-1 bg-secondary rounded-full overflow-hidden">
                    <div
                      className="h-full bg-accent rounded-full transition-all duration-300"
                      style={{ width: `${img.progress}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* REVIEW STEP */}
      {step === "review" && (
        <div className="px-5 mt-2 space-y-4">
          {extractedCards.length > 0 ? (
            <>
              {/* Summary */}
              <div className="flex items-center gap-3 ios-card p-4">
                <div className="flex -space-x-2">
                  {images.slice(0, 3).map((img, i) => (
                    <img
                      key={i}
                      src={img.url}
                      className="w-10 h-10 rounded-lg object-cover border-2 border-card"
                      alt=""
                    />
                  ))}
                  {images.length > 3 && (
                    <div className="w-10 h-10 rounded-lg bg-secondary border-2 border-card flex items-center justify-center">
                      <span className="text-xs font-medium text-muted-foreground">
                        +{images.length - 3}
                      </span>
                    </div>
                  )}
                </div>
                <div>
                  <p className="font-semibold text-sm">{images.length}장에서 인식</p>
                  <p className="text-muted-foreground text-xs">
                    {extractedCards.length}개 단어 발견
                  </p>
                </div>
              </div>

              <input
                type="text"
                placeholder="단어장 이름 (선택사항)"
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                className="w-full bg-input rounded-xl px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
              />

              <div className="space-y-2">
                {extractedCards.map((card) => (
                  <div
                    key={card.id}
                    className="ios-card p-4 flex items-center justify-between"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">{card.english}</p>
                      <p className="text-muted-foreground text-sm truncate">{card.korean}</p>
                    </div>
                    <button
                      onClick={() => removeCard(card.id)}
                      className="p-1.5 text-muted-foreground ml-2 shrink-0"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add more images */}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full ios-card p-4 flex items-center justify-center gap-2 text-muted-foreground text-sm"
              >
                <Plus size={16} />
                사진 더 추가하기
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleInputChange}
              />

              <button
                onClick={handleSave}
                className="w-full bg-accent text-accent-foreground py-3.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Check size={18} />
                플래시카드 만들기 ({extractedCards.length}개)
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-4 mt-12">
              <p className="text-muted-foreground text-center text-sm leading-relaxed">
                단어를 인식하지 못했습니다.<br />
                영어단어와 한글 뜻이 있는 단어장을 촬영해주세요.
              </p>
              {rawText && (
                <details className="w-full ios-card p-3">
                  <summary className="text-sm text-muted-foreground cursor-pointer">
                    인식된 텍스트 보기
                  </summary>
                  <pre className="mt-2 text-xs text-muted-foreground whitespace-pre-wrap">
                    {rawText}
                  </pre>
                </details>
              )}
              <button
                onClick={reset}
                className="bg-secondary text-secondary-foreground px-6 py-3 rounded-xl font-semibold text-sm"
              >
                다시 촬영하기
              </button>
            </div>
          )}
        </div>
      )}

      <BottomNav />
    </div>
  );
}

import { useState, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Image as ImageIcon, ArrowLeft, Loader2, Check, X } from "lucide-react";
import { extractTextFromImage, parseVocabulary } from "@/lib/ocr";
import { saveDeck, generateId, type FlashCard } from "@/lib/flashcard-store";
import BottomNav from "@/components/BottomNav";

export default function Capture() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [preview, setPreview] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [extractedCards, setExtractedCards] = useState<FlashCard[]>([]);
  const [rawText, setRawText] = useState("");
  const [step, setStep] = useState<"select" | "processing" | "review">("select");
  const [deckName, setDeckName] = useState("");

  const handleFile = useCallback(async (file: File) => {
    const url = URL.createObjectURL(file);
    setPreview(url);
    setStep("processing");
    setProcessing(true);
    setProgress(0);

    try {
      const text = await extractTextFromImage(file, setProgress);
      setRawText(text);
      const cards = parseVocabulary(text);
      setExtractedCards(cards);
      setStep("review");
    } catch {
      setStep("select");
    } finally {
      setProcessing(false);
    }
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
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
    setPreview(null);
    setExtractedCards([]);
    setRawText("");
    setStep("select");
    setDeckName("");
  };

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

      {step === "select" && (
        <div className="px-5 mt-8 space-y-4">
          <p className="text-muted-foreground text-sm mb-6">
            단어장 사진을 촬영하거나 갤러리에서 선택하세요.
          </p>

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
              <p className="text-muted-foreground text-sm">갤러리에서 사진을 선택합니다</p>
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
            className="hidden"
            onChange={handleInputChange}
          />
        </div>
      )}

      {step === "processing" && (
        <div className="px-5 mt-8 flex flex-col items-center gap-6">
          {preview && (
            <img
              src={preview}
              alt="촬영된 이미지"
              className="w-full max-w-sm rounded-xl object-cover max-h-64"
            />
          )}
          <div className="flex flex-col items-center gap-3 mt-4">
            <Loader2 size={32} className="text-accent animate-spin" />
            <p className="text-muted-foreground text-sm">
              텍스트를 인식하고 있습니다... {progress}%
            </p>
            <div className="w-48 h-1.5 bg-secondary rounded-full overflow-hidden">
              <div
                className="h-full bg-accent rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {step === "review" && (
        <div className="px-5 mt-2 space-y-4">
          {extractedCards.length > 0 ? (
            <>
              <input
                type="text"
                placeholder="단어장 이름 (선택사항)"
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
                className="w-full bg-input rounded-xl px-4 py-3 text-sm outline-none placeholder:text-muted-foreground"
              />

              <p className="text-muted-foreground text-sm">
                {extractedCards.length}개의 단어가 인식되었습니다
              </p>

              <div className="space-y-2">
                {extractedCards.map((card) => (
                  <div
                    key={card.id}
                    className="ios-card p-4 flex items-center justify-between"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{card.korean}</p>
                      <p className="text-muted-foreground text-sm truncate">
                        {card.english}
                      </p>
                    </div>
                    <button
                      onClick={() => removeCard(card.id)}
                      className="p-1.5 text-muted-foreground"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>

              <button
                onClick={handleSave}
                className="w-full bg-accent text-accent-foreground py-3.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2"
              >
                <Check size={18} />
                플래시카드 만들기
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center gap-4 mt-12">
              <p className="text-muted-foreground text-center text-sm leading-relaxed">
                단어를 인식하지 못했습니다.<br />
                한글과 영어가 함께 있는 단어장을 촬영해주세요.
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

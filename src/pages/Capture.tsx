import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { clearApiKey, getApiKeyStorageMode, hasStoredApiKey, saveApiKey } from "@/lib/api-key";
import { mergeFlashCards, saveDeck, generateId, type FlashCard } from "@/lib/flashcard-store";
import { extractTextFromImage, isOcrConfigured, parseVocabulary } from "@/lib/ocr";
import { splitMeanings } from "@/lib/vocabulary";
import BottomNav from "@/components/BottomNav";

interface ProcessingImage {
  id: string;
  file: File;
  url: string;
  progress: number;
  status: "pending" | "processing" | "done" | "error";
}

const guideItems = [
  "OpenAI에서 API 키 생성",
  "키를 입력하고 저장",
  "사진 업로드 후 검토",
];

const supportedFormats = ["표형 단어장", "번호 뜻", "여러 장 업로드", "다의어 병합"];

function createDraftCard(partial?: Partial<FlashCard>): FlashCard {
  const meanings = splitMeanings(partial?.meanings ?? partial?.korean);

  return {
    id: partial?.id || generateId(),
    english: partial?.english ?? "",
    meanings,
    korean: partial?.korean ?? meanings.join("\n"),
    createdAt: partial?.createdAt ?? Date.now(),
    correctCount: partial?.correctCount ?? 0,
    incorrectCount: partial?.incorrectCount ?? 0,
    masteryLevel: partial?.masteryLevel ?? "new",
  };
}

function mergeDraftCards(cards: FlashCard[]) {
  return mergeFlashCards(cards).map((card) =>
    createDraftCard({
      ...card,
      korean: card.meanings.join("\n"),
    }),
  );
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

  const [apiKeyMode, setApiKeyMode] = useState(() => getApiKeyStorageMode() ?? "session");
  const [hasApiKey, setHasApiKey] = useState(() => hasStoredApiKey());
  const [showApiSetup, setShowApiSetup] = useState(() => !hasStoredApiKey());
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [persistApiKey, setPersistApiKey] = useState(() => getApiKeyStorageMode() === "local");

  const handleSaveApiKey = () => {
    if (!apiKeyInput.trim()) {
      clearApiKey();
      setHasApiKey(false);
      setApiKeyMode("session");
      return;
    }

    const nextMode = persistApiKey ? "local" : "session";
    saveApiKey(apiKeyInput, nextMode);
    setHasApiKey(true);
    setApiKeyMode(nextMode);
    setShowApiSetup(false);
    setApiKeyInput("");
  };

  const handleClearApiKey = () => {
    clearApiKey();
    setHasApiKey(false);
    setApiKeyMode("session");
    setApiKeyInput("");
    setShowApiSetup(true);
  };

  const processFiles = useCallback(async (files: File[]) => {
    if (!isOcrConfigured()) {
      setShowApiSetup(true);
      alert("먼저 OpenAI API 키를 입력해주세요.");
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

    setImages((prev) => [...prev, ...newImages]);
    setStep("processing");

    const allCards: FlashCard[] = [];
    let allRawText = "";

    for (const image of newImages) {
      setImages((prev) =>
        prev.map((item) => (item.id === image.id ? { ...item, status: "processing" } : item)),
      );

      try {
        const text = await extractTextFromImage(image.file, (progress) => {
          setImages((prev) =>
            prev.map((item) => (item.id === image.id ? { ...item, progress } : item)),
          );
        });

        allRawText += (allRawText ? "\n\n" : "") + text;
        allCards.push(...parseVocabulary(text));

        setImages((prev) =>
          prev.map((item) =>
            item.id === image.id ? { ...item, status: "done", progress: 100 } : item,
          ),
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        allRawText += (allRawText ? "\n\n" : "") + `오류 발생: ${message}`;

        setImages((prev) =>
          prev.map((item) =>
            item.id === image.id ? { ...item, status: "error", progress: 100 } : item,
          ),
        );
      }
    }

    setRawText((prev) => prev + (prev && allRawText ? "\n\n" : "") + allRawText);
    setExtractedCards((prev) => mergeDraftCards([...prev, ...allCards]));
    setStep("review");
  }, []);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    if (files.length > 0) processFiles(files);
    event.target.value = "";
  };

  const handleSave = () => {
    const cleanedCards = mergeFlashCards(extractedCards).filter(
      (card) => card.english.trim() && card.meanings.length > 0,
    );

    if (cleanedCards.length === 0) return;

    const deck = {
      id: generateId(),
      name: deckName || `단어장 ${new Date().toLocaleDateString("ko-KR")}`,
      cards: cleanedCards,
      createdAt: Date.now(),
    };

    saveDeck(deck);
    navigate(`/study/${deck.id}`);
  };

  const removeCard = (id: string) => {
    setExtractedCards((prev) => prev.filter((card) => card.id !== id));
  };

  const updateCardEnglish = (id: string, english: string) => {
    setExtractedCards((prev) =>
      prev.map((card) => (card.id === id ? { ...card, english } : card)),
    );
  };

  const updateCardMeanings = (id: string, korean: string) => {
    setExtractedCards((prev) =>
      prev.map((card) =>
        card.id === id
          ? {
              ...card,
              korean,
              meanings: splitMeanings(korean),
            }
          : card,
      ),
    );
  };

  const addManualCard = () => {
    setExtractedCards((prev) => [...prev, createDraftCard()]);
  };

  const reset = () => {
    images.forEach((image) => URL.revokeObjectURL(image.url));
    setImages([]);
    setExtractedCards([]);
    setRawText("");
    setStep("select");
    setDeckName("");
  };

  const openPicker = (mode: "camera" | "gallery") => {
    if (!hasApiKey) {
      setShowApiSetup(true);
      return;
    }

    if (mode === "camera") {
      cameraInputRef.current?.click();
      return;
    }

    fileInputRef.current?.click();
  };

  const totalProgress =
    images.length > 0
      ? Math.round(images.reduce((sum, image) => sum + image.progress, 0) / images.length)
      : 0;

  const validCardCount = mergeFlashCards(extractedCards).length;
  const apiStatusLabel = hasApiKey
    ? apiKeyMode === "local"
      ? "기기 저장"
      : "세션 저장"
    : "미연결";

  return (
    <div className="min-h-screen pb-28">
      <div className="page-shell space-y-4 px-0 pt-4">
        <header className="flex items-center gap-3 px-1 pt-2">
          {step !== "select" && (
            <button
              onClick={reset}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
              Capture
            </p>
            <h1 className="mt-1 text-2xl font-semibold">
              {step === "select" && "사진으로 카드 만들기"}
              {step === "processing" && "이미지 분석 중"}
              {step === "review" && "OCR 결과 검토"}
            </h1>
          </div>
        </header>

        {step === "select" && (
          <>
            <section className="section-card px-4 py-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold">한 화면에서 바로 시작</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    API 키를 연결한 뒤 사진을 올리면 단어와 뜻을 카드로 정리합니다.
                  </p>
                </div>
                <span className="glass-chip px-3 py-1 text-xs font-medium">{apiStatusLabel}</span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2">
                {guideItems.map((item, index) => (
                  <div key={item} className="rounded-2xl bg-secondary px-3 py-3">
                    <p className="text-[11px] text-muted-foreground">0{index + 1}</p>
                    <p className="mt-1 text-sm font-medium leading-5">{item}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-2xl border border-border bg-secondary/60 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-background text-primary">
                      <KeyRound size={18} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">API 키 연결</p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        처음 한 번만 설정하면 됩니다.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowApiSetup((prev) => !prev)}
                    className="text-sm font-medium text-primary"
                  >
                    {showApiSetup ? "닫기" : "열기"}
                  </button>
                </div>

                {showApiSetup && (
                  <div className="mt-4 space-y-3">
                    <p className="text-sm leading-6 text-muted-foreground">
                      공용 기기라면 세션 저장을 권장합니다. 브라우저에서 직접 OCR API를
                      호출하므로 완전한 키 보호가 필요한 경우엔 서버 프록시가 가장 안전합니다.
                    </p>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="password"
                        value={apiKeyInput}
                        onChange={(event) => setApiKeyInput(event.target.value)}
                        placeholder="sk-proj-..."
                        className="flex-1 rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-primary"
                      />
                      <button
                        onClick={handleSaveApiKey}
                        className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
                      >
                        저장
                      </button>
                    </div>

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <label className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={persistApiKey}
                          onChange={(event) => setPersistApiKey(event.target.checked)}
                        />
                        이 기기에 계속 저장하기
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href="https://platform.openai.com/api-keys"
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-2 text-xs font-medium text-foreground"
                        >
                          키 만들기
                          <ExternalLink size={13} />
                        </a>
                        {hasApiKey && (
                          <button
                            onClick={handleClearApiKey}
                            className="rounded-full border border-border bg-background px-3 py-2 text-xs font-medium text-muted-foreground"
                          >
                            키 삭제
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  onClick={() => openPicker("camera")}
                  className="action-card px-4 py-4 text-left"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-primary">
                    <Camera size={18} />
                  </div>
                  <p className="mt-3 text-sm font-semibold">카메라 촬영</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    바로 찍어서 분석
                  </p>
                </button>
                <button
                  onClick={() => openPicker("gallery")}
                  className="action-card px-4 py-4 text-left"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-primary">
                    <ImageIcon size={18} />
                  </div>
                  <p className="mt-3 text-sm font-semibold">사진 선택</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    여러 장 업로드
                  </p>
                </button>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {supportedFormats.map((item) => (
                  <span key={item} className="glass-chip px-3 py-1 text-xs text-muted-foreground">
                    {item}
                  </span>
                ))}
              </div>

              {!hasApiKey && (
                <div className="mt-4 flex items-start gap-2 rounded-2xl bg-destructive/8 px-3 py-3 text-sm text-destructive">
                  <ShieldAlert size={16} className="mt-0.5 shrink-0" />
                  API 키를 먼저 저장해야 업로드를 시작할 수 있습니다.
                </div>
              )}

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
            </section>
          </>
        )}

        {step === "processing" && (
          <>
            <section className="section-card px-4 py-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold">분석 진행률</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {images.length}장 중 {images.filter((image) => image.status === "done").length}장 완료
                  </p>
                </div>
                <span className="glass-chip px-3 py-1 text-xs font-medium">{totalProgress}%</span>
              </div>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${totalProgress}%` }}
                />
              </div>
            </section>

            <section className="grid grid-cols-2 gap-3">
              {images.map((image, index) => (
                <div key={image.id} className="section-card overflow-hidden">
                  <div className="relative">
                    <img
                      src={image.url}
                      alt={`이미지 ${index + 1}`}
                      className="h-36 w-full object-cover"
                    />
                    <div className="absolute inset-x-3 top-3 flex items-center justify-between">
                      <span className="glass-chip px-2.5 py-1 text-[11px]">
                        이미지 {index + 1}
                      </span>
                      <span className="glass-chip px-2.5 py-1 text-[11px]">
                        {image.status === "processing" && "분석 중"}
                        {image.status === "done" && "완료"}
                        {image.status === "error" && "오류"}
                        {image.status === "pending" && "대기"}
                      </span>
                    </div>
                  </div>
                  <div className="px-3 py-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>OCR</span>
                      <span>{image.progress}%</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary transition-all duration-300"
                        style={{ width: `${image.progress}%` }}
                      />
                    </div>
                    {image.status === "processing" && (
                      <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                        <Loader2 size={14} className="animate-spin" />
                        처리 중
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </section>
          </>
        )}

        {step === "review" && (
          <>
            <section className="section-card px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">저장 전 검토</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    수정 후 바로 단어장으로 저장하세요.
                  </p>
                </div>
                <span className="glass-chip px-3 py-1 text-xs font-medium">
                  카드 {validCardCount}개
                </span>
              </div>

              <div className="mt-4 space-y-3">
                <input
                  type="text"
                  placeholder="단어장 이름"
                  value={deckName}
                  onChange={(event) => setDeckName(event.target.value)}
                  className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-primary"
                />

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-2xl border border-border bg-secondary px-4 py-3 text-sm font-medium text-foreground"
                  >
                    사진 더 추가
                  </button>
                  <button
                    onClick={addManualCard}
                    className="rounded-2xl border border-border bg-secondary px-4 py-3 text-sm font-medium text-foreground"
                  >
                    카드 직접 추가
                  </button>
                </div>

                <button
                  onClick={handleSave}
                  disabled={validCardCount === 0}
                  className="w-full rounded-2xl bg-primary px-5 py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  플래시카드 만들기 ({validCardCount}개)
                </button>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleInputChange}
              />
            </section>

            {extractedCards.length > 0 ? (
              <section className="section-card px-4 py-4">
                <div className="space-y-3">
                  {extractedCards.map((card) => (
                    <div key={card.id} className="action-card px-3 py-3">
                      <div className="flex items-start gap-3">
                        <div className="flex-1 space-y-2.5">
                          <input
                            type="text"
                            value={card.english}
                            onChange={(event) => updateCardEnglish(card.id, event.target.value)}
                            placeholder="영어 단어"
                            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary"
                          />
                          <textarea
                            value={card.korean}
                            onChange={(event) => updateCardMeanings(card.id, event.target.value)}
                            placeholder={"뜻 1\n뜻 2"}
                            rows={Math.max(2, card.meanings.length || 2)}
                            className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none transition-colors focus:border-primary resize-y"
                          />
                          <p className="text-xs text-muted-foreground">
                            뜻 {card.meanings.length}개
                          </p>
                        </div>
                        <button
                          onClick={() => removeCard(card.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                          aria-label="카드 삭제"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              <section className="section-card px-4 py-5">
                <p className="text-sm font-medium">단어를 인식하지 못했습니다.</p>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">
                  다시 촬영하거나 수동으로 카드를 추가해 주세요.
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={addManualCard}
                    className="rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"
                  >
                    수동 추가
                  </button>
                  <button
                    onClick={reset}
                    className="rounded-full border border-border bg-secondary px-4 py-2.5 text-sm font-medium text-foreground"
                  >
                    다시 촬영
                  </button>
                </div>
              </section>
            )}

            {rawText && (
              <section className="section-card px-4 py-4">
                <details>
                  <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
                    OCR 원문 보기
                  </summary>
                  <pre className="mt-3 whitespace-pre-wrap rounded-2xl bg-secondary p-3 text-xs leading-6 text-muted-foreground">
                    {rawText}
                  </pre>
                </details>
              </section>
            )}
          </>
        )}
      </div>

      <BottomNav />
    </div>
  );
}

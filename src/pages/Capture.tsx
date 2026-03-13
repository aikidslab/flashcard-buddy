import { useCallback, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Camera,
  Check,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  Wand2,
  X,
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

const workflowSteps = [
  {
    title: "API 키 연결",
    description: "OCR를 실행할 OpenAI 키를 넣습니다.",
  },
  {
    title: "단어장 업로드",
    description: "카메라 촬영이나 여러 장 이미지를 올립니다.",
  },
  {
    title: "결과 검토",
    description: "뜻을 수정하고 카드로 저장합니다.",
  },
];

const apiGuide = [
  "OpenAI 플랫폼에서 새 비밀 키를 만듭니다.",
  "`sk-proj-...` 형태의 키를 아래 입력창에 붙여넣습니다.",
  "공용 PC가 아니면 기기 저장, 아니면 세션 저장을 권장합니다.",
];

const captureTips = [
  "그림자보다 페이지 글자가 선명하게 보이도록 밝은 곳에서 찍기",
  "페이지를 정면에서 촬영해서 표의 줄이 기울지 않게 맞추기",
  "한 장에 너무 많은 칸을 넣기보다 페이지 단위로 여러 장 업로드하기",
];

const supportedFormats = [
  "표형 단어장",
  "번호형 뜻",
  "줄바꿈 뜻",
  "여러 장 업로드",
  "다의어 병합",
];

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

  const doneCount = images.filter((image) => image.status === "done").length;
  const validCardCount = mergeFlashCards(extractedCards).length;
  const apiStatusLabel = hasApiKey
    ? apiKeyMode === "local"
      ? "이 기기에 저장됨"
      : "이번 세션에만 저장됨"
    : "아직 연결되지 않음";

  return (
    <div className="min-h-screen pb-32">
      <div className="page-shell pt-8 md:pt-10 space-y-6">
        <div className="flex items-center gap-3">
          {step !== "select" && (
            <button
              onClick={reset}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-foreground"
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              OCR Workflow
            </p>
            <h1 className="mt-1 text-3xl font-bold">
              {step === "select" && "사진으로 카드 만들기"}
              {step === "processing" && "이미지 분석 중"}
              {step === "review" && "결과 검토하기"}
            </h1>
          </div>
        </div>

        {step === "select" && (
          <>
            <section className="hero-panel p-6 md:p-8">
              <div className="flex flex-wrap items-center gap-2">
                <span className="glass-chip px-3 py-1 text-xs font-semibold text-foreground">
                  OCR Studio
                </span>
                <span
                  className={`glass-chip px-3 py-1 text-xs ${
                    hasApiKey ? "text-foreground" : "text-destructive"
                  }`}
                >
                  {hasApiKey ? "API 연결 완료" : "API 키 필요"}
                </span>
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-[1.16fr_0.84fr]">
                <div className="space-y-4">
                  <div className="space-y-3">
                    <h2 className="text-4xl font-bold leading-tight md:text-5xl">
                      단어집 사진을
                      <br />
                      플래시카드 흐름으로 정리합니다
                    </h2>
                    <p className="max-w-2xl text-sm leading-7 text-muted-foreground md:text-base">
                      API 키를 한 번 연결한 뒤, 이미지를 올리면 OCR이 영어 단어와 여러 뜻을
                      읽어옵니다. 마지막 검토 화면에서 직접 수정한 뒤 바로 학습할 수 있습니다.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {workflowSteps.map((item, index) => (
                      <div key={item.title} className="action-card p-4">
                        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                          Step 0{index + 1}
                        </p>
                        <p className="mt-2 text-base font-semibold">{item.title}</p>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="section-card p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        OCR Guide
                      </p>
                      <h3 className="mt-2 text-2xl font-bold">잘 읽히는 이미지 유형</h3>
                    </div>
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                      <Wand2 size={22} />
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {supportedFormats.map((item) => (
                      <span key={item} className="glass-chip px-3 py-1 text-xs text-muted-foreground">
                        {item}
                      </span>
                    ))}
                  </div>

                  <div className="mt-5 action-card p-4">
                    <p className="text-sm text-muted-foreground">추출 예시</p>
                    <div className="mt-3 space-y-3">
                      <div className="rounded-2xl bg-white/5 px-4 py-3">
                        <p className="text-lg font-semibold">captain</p>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          1. 선장
                          <br />
                          2. 주장
                          <br />
                          3. 우두머리
                        </p>
                      </div>
                      <div className="rounded-2xl bg-white/5 px-4 py-3">
                        <p className="text-lg font-semibold">solar</p>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          1. 태양의
                          <br />
                          2. 태양 에너지의
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
              <section className="section-card p-5 md:p-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                      <KeyRound size={22} />
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Step 01
                      </p>
                      <h2 className="mt-2 text-2xl font-bold">API 키 연결</h2>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">
                        이 앱은 OpenAI OCR 호출에 사용자 키를 사용합니다. 키는 기본적으로 이번
                        브라우저 세션에만 저장되며, 원하면 이 기기에 계속 보관할 수 있습니다.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowApiSetup((prev) => !prev)}
                    className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-foreground"
                  >
                    {showApiSetup ? "설명 접기" : "설명 열기"}
                  </button>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span
                    className={`glass-chip px-3 py-1 text-xs font-medium ${
                      hasApiKey ? "text-foreground" : "text-destructive"
                    }`}
                  >
                    현재 상태: {apiStatusLabel}
                  </span>
                  <span className="glass-chip px-3 py-1 text-xs text-muted-foreground">
                    권장: 공용 PC는 세션 저장
                  </span>
                </div>

                {showApiSetup && (
                  <div className="mt-5 space-y-5">
                    <div className="grid gap-3 md:grid-cols-3">
                      {apiGuide.map((item, index) => (
                        <div key={item} className="action-card p-4">
                          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                            Guide 0{index + 1}
                          </p>
                          <p className="mt-2 text-sm leading-6 text-muted-foreground">{item}</p>
                        </div>
                      ))}
                    </div>

                    <div className="action-card p-4">
                      <div className="flex flex-col gap-3">
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="password"
                            value={apiKeyInput}
                            onChange={(event) => setApiKeyInput(event.target.value)}
                            placeholder="sk-proj-..."
                            className="flex-1 rounded-2xl border border-white/10 bg-background/80 px-4 py-3 text-sm outline-none transition-colors focus:border-primary"
                          />
                          <button
                            onClick={handleSaveApiKey}
                            className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-[0_14px_28px_rgba(35,67,58,0.14)]"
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
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href="https://platform.openai.com/api-keys"
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-foreground"
                            >
                              OpenAI에서 키 만들기
                              <ExternalLink size={14} />
                            </a>
                            {hasApiKey && (
                              <button
                                onClick={handleClearApiKey}
                                className="rounded-full border border-transparent bg-white/5 px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-destructive/12 hover:text-destructive"
                              >
                                저장된 키 삭제
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="action-card p-4">
                        <div className="flex items-start gap-3">
                          <ShieldCheck className="mt-1 text-primary" size={18} />
                          <div>
                            <p className="font-semibold">보안 안내</p>
                            <p className="mt-1 text-sm leading-6 text-muted-foreground">
                              현재 구조는 브라우저에서 직접 API를 호출하므로 완전한 키 보호는
                              아닙니다. 가장 안전한 방식은 추후 서버 프록시 연결입니다.
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="action-card p-4">
                        <div className="flex items-start gap-3">
                          <Sparkles className="mt-1 text-primary" size={18} />
                          <div>
                            <p className="font-semibold">왜 API가 필요한가요?</p>
                            <p className="mt-1 text-sm leading-6 text-muted-foreground">
                              이미지에서 단어, 여러 뜻, 줄바꿈된 의미를 일반 OCR보다 더 정확하게
                              구조화하기 위해 AI 비전 분석을 사용합니다.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              <div className="space-y-4">
                <section className="section-card p-5 md:p-6">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                      <ImageIcon size={22} />
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Step 02
                      </p>
                      <h2 className="mt-2 text-2xl font-bold">사진 업로드</h2>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">
                        API 키를 저장한 뒤, 카메라 촬영이나 갤러리 업로드로 OCR을 시작하세요.
                        여러 장 업로드도 가능합니다.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3">
                    <button
                      onClick={() => openPicker("camera")}
                      className="action-card w-full p-4 text-left"
                    >
                      <div className="flex items-center gap-4">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                          <Camera size={22} />
                        </div>
                        <div className="flex-1">
                          <p className="text-base font-semibold">카메라로 바로 촬영</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            페이지를 정면에서 찍어 빠르게 OCR을 시작합니다.
                          </p>
                        </div>
                      </div>
                    </button>

                    <button
                      onClick={() => openPicker("gallery")}
                      className="action-card w-full p-4 text-left"
                    >
                      <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                        <ImageIcon size={22} />
                      </div>
                        <div className="flex-1">
                          <p className="text-base font-semibold">갤러리에서 여러 장 선택</p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            긴 단어집도 페이지별로 나눠 올리면 정확도가 더 안정적입니다.
                          </p>
                        </div>
                      </div>
                    </button>
                  </div>

                  {!hasApiKey && (
                    <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      <TriangleAlert size={14} />
                      업로드 전 API 키를 먼저 저장해 주세요.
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

                <section className="section-card p-5 md:p-6">
                  <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <ShieldCheck size={22} />
                  </div>
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        촬영 팁
                      </p>
                      <h2 className="mt-2 text-2xl font-bold">정확도를 높이는 방법</h2>
                    </div>
                  </div>

                  <div className="mt-5 space-y-3">
                    {captureTips.map((tip) => (
                      <div key={tip} className="action-card p-4">
                        <div className="flex items-start gap-3">
                          <div className="mt-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary/12 text-primary">
                            <Check size={14} />
                          </div>
                          <p className="text-sm leading-6 text-muted-foreground">{tip}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          </>
        )}

        {step === "processing" && (
          <>
            <section className="hero-panel p-6 md:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    OCR Progress
                  </p>
                  <h2 className="mt-2 text-3xl font-bold">이미지에서 단어를 읽는 중입니다</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    사진 수가 많아도 순서대로 처리됩니다. 분석이 끝나면 바로 검토 화면으로
                    넘어갑니다.
                  </p>
                </div>
                <div className="glass-chip px-4 py-2 text-sm font-medium text-foreground">
                  {doneCount} / {images.length}장 완료
                </div>
              </div>

              <div className="mt-6">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>전체 진행률</span>
                  <span>{totalProgress}%</span>
                </div>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/8">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-300"
                    style={{ width: `${totalProgress}%` }}
                  />
                </div>
              </div>
            </section>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {images.map((image, index) => (
                <div key={image.id} className="section-card overflow-hidden">
                  <div className="relative">
                    <img
                      src={image.url}
                      alt={`업로드 이미지 ${index + 1}`}
                      className="h-56 w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-950/42" />
                    <div className="absolute inset-x-4 top-4 flex items-center justify-between">
                      <span className="glass-chip px-3 py-1 text-xs text-foreground">
                        이미지 {index + 1}
                      </span>
                      <span className="glass-chip px-3 py-1 text-xs text-foreground">
                        {image.status === "processing" && "분석 중"}
                        {image.status === "done" && "완료"}
                        {image.status === "error" && "오류"}
                        {image.status === "pending" && "대기"}
                      </span>
                    </div>

                    <div className="absolute inset-x-4 bottom-4">
                      <div className="rounded-2xl bg-slate-950/50 px-4 py-3 backdrop-blur-md">
                        <div className="flex items-center justify-between text-xs text-white/80">
                          <span>OCR 상태</span>
                          <span>{image.progress}%</span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/12">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-300"
                            style={{ width: `${image.progress}%` }}
                          />
                        </div>
                        {image.status === "processing" && (
                          <div className="mt-3 flex items-center gap-2 text-sm text-white">
                            <Loader2 size={16} className="animate-spin" />
                            OCR 분석 중
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {step === "review" && (
          <>
            <section className="hero-panel p-6 md:p-8">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Review Before Save
                  </p>
                  <h2 className="mt-2 text-3xl font-bold">OCR 결과를 검토하고 저장하세요</h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                    여러 뜻은 줄바꿈이나 쉼표로 정리하면 자동으로 같은 카드 안에 묶입니다.
                    저장 전에 오탈자만 빠르게 다듬어 주세요.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="glass-chip px-3 py-1 text-xs text-foreground">
                    이미지 {images.length}장
                  </span>
                  <span className="glass-chip px-3 py-1 text-xs text-foreground">
                    저장 가능한 카드 {validCardCount}개
                  </span>
                </div>
              </div>
            </section>

            {extractedCards.length > 0 ? (
              <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-4">
                  <section className="section-card p-5 md:p-6">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                      Deck Name
                    </p>
                    <h3 className="mt-2 text-2xl font-bold">단어장 이름 정하기</h3>
                    <input
                      type="text"
                      placeholder="예: 수능 필수 단어 1"
                      value={deckName}
                      onChange={(event) => setDeckName(event.target.value)}
                      className="mt-4 w-full rounded-2xl border border-white/10 bg-background/80 px-4 py-3 text-sm outline-none transition-colors focus:border-primary"
                    />
                  </section>

                  <section className="section-card p-5 md:p-6">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                          OCR Cards
                        </p>
                        <h3 className="mt-2 text-2xl font-bold">카드 내용 편집</h3>
                      </div>
                      <button
                        onClick={addManualCard}
                        className="inline-flex items-center gap-2 rounded-full bg-white/6 px-4 py-2 text-sm font-medium text-foreground"
                      >
                        <Plus size={16} />
                        카드 추가
                      </button>
                    </div>

                    <div className="mt-5 space-y-3">
                      {extractedCards.map((card) => (
                        <div key={card.id} className="action-card p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 space-y-3">
                              <input
                                type="text"
                                value={card.english}
                                onChange={(event) => updateCardEnglish(card.id, event.target.value)}
                                placeholder="영어 단어"
                                className="w-full rounded-2xl border border-white/10 bg-background/80 px-4 py-3 text-sm outline-none transition-colors focus:border-primary"
                              />
                              <textarea
                                value={card.korean}
                                onChange={(event) => updateCardMeanings(card.id, event.target.value)}
                                placeholder={"뜻 1\n뜻 2"}
                                rows={Math.max(2, card.meanings.length || 2)}
                                className="w-full rounded-2xl border border-white/10 bg-background/80 px-4 py-3 text-sm outline-none transition-colors focus:border-primary resize-y"
                              />
                              <p className="text-xs text-muted-foreground">
                                현재 인식된 뜻 {card.meanings.length}개
                              </p>
                            </div>
                            <button
                              onClick={() => removeCard(card.id)}
                              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-muted-foreground transition-colors hover:bg-destructive/12 hover:text-destructive"
                              aria-label="카드 삭제"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                <div className="space-y-4">
                  <section className="section-card p-5 md:p-6">
                    <div className="flex items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                        <Sparkles size={22} />
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                          Quick Actions
                        </p>
                        <h3 className="mt-2 text-2xl font-bold">바로 저장하거나 더 추가하기</h3>
                      </div>
                    </div>

                    <div className="mt-5 flex -space-x-3">
                      {images.slice(0, 4).map((image) => (
                        <img
                          key={image.id}
                          src={image.url}
                          alt=""
                          className="h-12 w-12 rounded-2xl border-2 border-card object-cover"
                        />
                      ))}
                      {images.length > 4 && (
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-card bg-white/6 text-xs text-muted-foreground">
                          +{images.length - 4}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 grid gap-3">
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="action-card w-full p-4 text-left"
                      >
                        <p className="text-base font-semibold">사진 더 추가하기</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          다른 페이지도 이어서 OCR에 합칠 수 있습니다.
                        </p>
                      </button>
                      <button
                        onClick={addManualCard}
                        className="action-card w-full p-4 text-left"
                      >
                        <p className="text-base font-semibold">수동 카드 추가</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          OCR이 놓친 단어를 직접 입력할 수 있습니다.
                        </p>
                      </button>
                      <button
                        onClick={handleSave}
                        disabled={validCardCount === 0}
                        className="rounded-[1.4rem] bg-primary px-5 py-4 text-sm font-semibold text-primary-foreground shadow-[0_18px_36px_rgba(35,67,58,0.14)] disabled:opacity-50"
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

                  {rawText && (
                    <section className="section-card p-5 md:p-6">
                      <details>
                        <summary className="cursor-pointer text-sm font-medium text-muted-foreground">
                          OCR 원문 보기
                        </summary>
                        <pre className="mt-4 whitespace-pre-wrap rounded-2xl bg-background/70 p-4 text-xs leading-6 text-muted-foreground">
                          {rawText}
                        </pre>
                      </details>
                    </section>
                  )}
                </div>
              </div>
            ) : (
              <section className="section-card p-6 md:p-8">
                <div className="flex flex-col items-start gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-destructive/12 text-destructive">
                    <TriangleAlert size={24} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold">단어를 인식하지 못했습니다</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">
                      원문을 확인한 뒤 다시 촬영하거나 수동으로 카드를 추가해 주세요.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={addManualCard}
                      className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
                    >
                      수동으로 카드 만들기
                    </button>
                    <button
                      onClick={reset}
                      className="rounded-full border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-foreground"
                    >
                      다시 촬영하기
                    </button>
                  </div>
                  {rawText && (
                    <pre className="w-full whitespace-pre-wrap rounded-2xl bg-background/70 p-4 text-xs leading-6 text-muted-foreground">
                      {rawText}
                    </pre>
                  )}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <BottomNav />
    </div>
  );
}

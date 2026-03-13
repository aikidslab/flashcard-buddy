import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  Layers3,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { deleteDeck, getDecks, type Deck } from "@/lib/flashcard-store";
import BottomNav from "@/components/BottomNav";

function formatDeckDate(timestamp: number) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
  }).format(new Date(timestamp));
}

const starterSteps = [
  {
    title: "API 키 연결",
    description: "OpenAI 키를 넣으면 OCR이 단어와 뜻을 읽어옵니다.",
  },
  {
    title: "단어장 촬영",
    description: "표형 단어장, 번호형 뜻, 여러 장 이미지도 함께 업로드할 수 있습니다.",
  },
  {
    title: "검토 후 저장",
    description: "OCR 결과를 다듬고 바로 플래시카드 학습으로 넘어갑니다.",
  },
];

export default function Index() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    setDecks(getDecks());
  }, []);

  const totalCards = useMemo(
    () => decks.reduce((sum, deck) => sum + deck.cards.length, 0),
    [decks],
  );
  const totalMastered = useMemo(
    () =>
      decks.reduce(
        (sum, deck) => sum + deck.cards.filter((card) => card.masteryLevel === "mastered").length,
        0,
      ),
    [decks],
  );
  const latestDeck = decks[0];

  const handleDelete = (id: string) => {
    deleteDeck(id);
    setDecks(getDecks());
  };

  return (
    <div className="min-h-screen pb-32">
      <div className="page-shell pt-8 md:pt-10 space-y-6">
        <section className="hero-panel p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="glass-chip px-3 py-1 text-xs font-semibold text-primary">
              Flashcard Buddy
            </span>
            <span className="glass-chip px-3 py-1 text-xs text-muted-foreground">
              사진 기반 영어 단어장
            </span>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-end">
            <div className="space-y-4">
              <div className="space-y-3">
                <h1 className="text-4xl font-bold leading-tight text-balance md:text-6xl">
                  사진 한 번으로
                  <br />
                  단어장을 플래시카드로
                </h1>
                <p className="max-w-2xl text-sm leading-7 text-muted-foreground md:text-base">
                  영어 단어집 이미지를 올리면 단어와 여러 뜻을 정리해 학습 카드로 바꿔줍니다.
                  OCR 결과는 저장 전에 직접 검토할 수 있어 실수도 바로 고칠 수 있습니다.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  onClick={() => navigate("/capture")}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-[0_18px_40px_rgba(35,67,58,0.16)] transition-transform hover:-translate-y-0.5"
                >
                  새 단어장 만들기
                  <ArrowRight size={16} />
                </button>
                {latestDeck && (
                  <button
                    onClick={() => navigate(`/study/${latestDeck.id}`)}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-foreground"
                  >
                    최근 단어장 이어서 보기
                    <Sparkles size={16} />
                  </button>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              <div className="section-card p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  전체 단어장
                </p>
                <p className="mt-3 text-3xl font-bold">{decks.length}</p>
              </div>
              <div className="section-card p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  저장된 카드
                </p>
                <p className="mt-3 text-3xl font-bold">{totalCards}</p>
              </div>
              <div className="section-card p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  최근 저장
                </p>
                <p className="mt-3 text-lg font-semibold">
                  {latestDeck ? formatDeckDate(latestDeck.createdAt) : "아직 없음"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {decks.length === 0 ? (
          <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="section-card p-5 md:p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/14 text-primary">
                  <BookOpen size={22} />
                </div>
                <div>
                  <h2 className="text-2xl font-bold">처음 시작하는 방법</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    3단계만 따라가면 바로 첫 단어장을 만들 수 있습니다.
                  </p>
                </div>
              </div>

              <div className="mt-6 grid gap-3">
                {starterSteps.map((step, index) => (
                  <div key={step.title} className="action-card p-4">
                      <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-secondary text-sm font-semibold text-primary">
                        0{index + 1}
                      </div>
                      <div>
                        <p className="text-base font-semibold">{step.title}</p>
                        <p className="mt-1 text-sm leading-6 text-muted-foreground">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="section-card p-5 md:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    미리 보기
                  </p>
                  <h2 className="mt-2 text-2xl font-bold">이런 흐름으로 학습돼요</h2>
                </div>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                  <Sparkles size={22} />
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <div className="action-card p-4">
                  <p className="text-sm text-muted-foreground">OCR 예시</p>
                  <div className="mt-3 space-y-3">
                    <div className="rounded-2xl bg-white/5 px-4 py-3">
                      <p className="text-lg font-semibold">bank</p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        1. 은행
                        <br />
                        2. 둑
                        <br />
                        3. 제방
                      </p>
                    </div>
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
                  </div>
                </div>

                <div className="action-card p-4">
                  <p className="text-base font-semibold">지원이 잘 되는 이미지</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    <span className="glass-chip px-3 py-1">표 형태 단어장</span>
                    <span className="glass-chip px-3 py-1">번호가 있는 뜻</span>
                    <span className="glass-chip px-3 py-1">여러 장 업로드</span>
                    <span className="glass-chip px-3 py-1">다의어 병합</span>
                  </div>
                </div>
              </div>
            </section>
          </div>
        ) : (
          <>
            <section className="grid gap-4 md:grid-cols-3">
              <div className="section-card p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/14 text-primary">
                    <Layers3 size={20} />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">단어장 수</p>
                    <p className="text-2xl font-bold">{decks.length}개</p>
                  </div>
                </div>
              </div>
              <div className="section-card p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-secondary text-primary">
                    <BookOpen size={20} />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">총 카드 수</p>
                    <p className="text-2xl font-bold">{totalCards}개</p>
                  </div>
                </div>
              </div>
              <div className="section-card p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/8 text-foreground">
                    <Check size={20} />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">마스터한 카드</p>
                    <p className="text-2xl font-bold">{totalMastered}개</p>
                  </div>
                </div>
              </div>
            </section>

            <section className="section-card p-5 md:p-6">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    My Decks
                  </p>
                  <h2 className="mt-2 text-2xl font-bold">최근 단어장</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    학습 중인 단어장을 다시 열거나 새 카드 생성을 시작할 수 있습니다.
                  </p>
                </div>
                <button
                  onClick={() => navigate("/capture")}
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
                >
                  <Plus size={16} />
                  단어장 추가
                </button>
              </div>

              <div className="mt-6 grid gap-3">
                {decks.map((deck) => {
                  const masteredCount = deck.cards.filter(
                    (card) => card.masteryLevel === "mastered",
                  ).length;

                  return (
                    <div key={deck.id} className="action-card p-4 md:p-5">
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <button
                          onClick={() => navigate(`/study/${deck.id}`)}
                          className="flex-1 text-left"
                        >
                          <div className="flex items-start gap-4">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-primary">
                              <BookOpen size={20} />
                            </div>
                            <div className="min-w-0">
                              <h3 className="truncate text-lg font-semibold">{deck.name}</h3>
                              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                                {deck.cards.length}개 카드 · 마스터 {masteredCount}개
                              </p>
                              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                <span className="glass-chip inline-flex items-center gap-1 px-3 py-1">
                                  <Clock3 size={12} />
                                  {formatDeckDate(deck.createdAt)}
                                </span>
                                <span className="glass-chip px-3 py-1">다의어 표시 지원</span>
                              </div>
                            </div>
                          </div>
                        </button>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => navigate(`/study/${deck.id}`)}
                            className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-foreground"
                          >
                            열기
                          </button>
                          <button
                            onClick={() => handleDelete(deck.id)}
                            className="flex h-11 w-11 items-center justify-center rounded-full border border-transparent bg-white/5 text-muted-foreground transition-colors hover:bg-destructive/12 hover:text-destructive"
                            aria-label={`${deck.name} 삭제`}
                          >
                            <Trash2 size={17} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>

      {decks.length > 0 && (
        <button
          onClick={() => navigate("/capture")}
          className="fixed bottom-28 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-[0_18px_40px_rgba(35,67,58,0.16)]"
        >
          <Plus size={18} />
          만들기
        </button>
      )}

      <BottomNav />
    </div>
  );
}

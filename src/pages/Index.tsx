import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, Clock3, Plus, Trash2 } from "lucide-react";
import { deleteDeck, getDecks, type Deck } from "@/lib/flashcard-store";
import BottomNav from "@/components/BottomNav";

function formatDeckDate(timestamp: number) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "numeric",
    day: "numeric",
  }).format(new Date(timestamp));
}

const quickSteps = [
  "API 키 연결",
  "사진 업로드",
  "검토 후 저장",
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

  const handleDelete = (id: string) => {
    deleteDeck(id);
    setDecks(getDecks());
  };

  return (
    <div className="min-h-screen pb-28">
      <div className="page-shell space-y-4 px-0 pt-4">
        <header className="px-1 pt-2">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Flashcard Buddy
          </p>
          <div className="mt-2 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-[1.65rem] font-semibold leading-tight">사진 단어장</h1>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                이미지에서 단어와 뜻을 뽑아 바로 학습 카드로 만듭니다.
              </p>
            </div>
            <button
              onClick={() => navigate("/capture")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_10px_24px_rgba(39,72,64,0.14)]"
              aria-label="새 단어장 만들기"
            >
              <Plus size={18} />
            </button>
          </div>
        </header>

        <section className="hero-panel px-5 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="glass-chip px-3 py-1 text-[11px] font-medium">
              모바일 빠른 시작
            </span>
            <span className="glass-chip px-3 py-1 text-[11px]">
              사진 여러 장 지원
            </span>
          </div>

          <div className="mt-4">
            <h2 className="text-xl font-semibold leading-snug">
              촬영하고,
              <br />
              검토한 뒤 바로 외우기
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              영어 단어집 페이지를 올리면 다의어까지 정리해서 플래시카드로 바꿉니다.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {quickSteps.map((step, index) => (
              <div key={step} className="rounded-2xl bg-white/10 px-3 py-3">
                <p className="text-[11px] text-white/70">0{index + 1}</p>
                <p className="mt-1 text-sm font-medium">{step}</p>
              </div>
            ))}
          </div>

          <button
            onClick={() => navigate("/capture")}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-primary"
          >
            지금 만들기
            <ArrowRight size={15} />
          </button>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <div className="section-card px-4 py-4">
            <p className="text-xs text-muted-foreground">단어장</p>
            <p className="mt-1 text-xl font-semibold">{decks.length}개</p>
          </div>
          <div className="section-card px-4 py-4">
            <p className="text-xs text-muted-foreground">카드 수</p>
            <p className="mt-1 text-xl font-semibold">{totalCards}개</p>
          </div>
        </section>

        <section className="section-card px-4 py-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold">내 단어장</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                저장한 단어장을 이어서 학습하세요.
              </p>
            </div>
            <button
              onClick={() => navigate("/capture")}
              className="rounded-full border border-border bg-secondary px-3 py-2 text-sm font-medium text-foreground"
            >
              새로 만들기
            </button>
          </div>

          {decks.length === 0 ? (
            <div className="mt-4 rounded-2xl bg-secondary px-4 py-5 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-background">
                <BookOpen size={20} className="text-muted-foreground" />
              </div>
              <p className="mt-3 text-sm font-medium">아직 저장된 단어장이 없습니다</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                촬영 화면에서 API 키를 넣고 첫 단어장을 만들어보세요.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {decks.map((deck) => (
                <div key={deck.id} className="action-card px-4 py-3">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => navigate(`/study/${deck.id}`)}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-primary">
                        <BookOpen size={17} />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{deck.name}</p>
                        <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{deck.cards.length}개 카드</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock3 size={11} />
                            {formatDeckDate(deck.createdAt)}
                          </span>
                        </div>
                      </div>
                    </button>

                    <button
                      onClick={() => handleDelete(deck.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`${deck.name} 삭제`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <BottomNav />
    </div>
  );
}

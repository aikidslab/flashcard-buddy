import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getDeck, updateCardStats, getWeakCards, type FlashCard } from "@/lib/flashcard-store";
import { motion } from "framer-motion";
import { ArrowLeft, RotateCcw, ChevronLeft, ChevronRight, Shuffle, Check, X, AlertCircle } from "lucide-react";

type Mode = "kr-to-en" | "en-to-kr";
type StudyFilter = "all" | "weak";

export default function Study() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const deck = useMemo(() => (id ? getDeck(id) : undefined), [id]);

  const [mode, setMode] = useState<Mode>("kr-to-en");
  const [filter, setFilter] = useState<StudyFilter>("all");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [cards, setCards] = useState<FlashCard[]>([]);
  const [sessionStats, setSessionStats] = useState({ correct: 0, incorrect: 0 });

  // Load cards based on filter
  useEffect(() => {
    if (!deck || !id) return;
    
    if (filter === "weak") {
      const weakCards = getWeakCards(id);
      setCards(weakCards.length > 0 ? weakCards : [...deck.cards]);
    } else {
      setCards([...deck.cards]);
    }
    setIndex(0);
    setFlipped(false);
  }, [deck, filter, id]);

  if (!deck) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">단어장을 찾을 수 없습니다</p>
      </div>
    );
  }

  const card = cards[index];
  const front = mode === "kr-to-en" ? card?.korean : card?.english;
  const back = mode === "kr-to-en" ? card?.english : card?.korean;

  const handleAnswer = (isCorrect: boolean) => {
    if (!card || !id) return;
    
    updateCardStats(id, card.id, isCorrect);
    setSessionStats(prev => ({
      correct: prev.correct + (isCorrect ? 1 : 0),
      incorrect: prev.incorrect + (isCorrect ? 0 : 1)
    }));

    // Auto-advance to next card
    setTimeout(() => {
      if (index < cards.length - 1) {
        next();
      } else {
        setFlipped(false);
      }
    }, 300);
  };

  const next = () => {
    setFlipped(false);
    setTimeout(() => setIndex((i) => Math.min(i + 1, cards.length - 1)), 150);
  };

  const prev = () => {
    setFlipped(false);
    setTimeout(() => setIndex((i) => Math.max(i - 1, 0)), 150);
  };

  const shuffle = () => {
    setFlipped(false);
    setIndex(0);
    setCards((prev) => [...prev].sort(() => Math.random() - 0.5));
  };

  const reset = () => {
    setIndex(0);
    setFlipped(false);
    setSessionStats({ correct: 0, incorrect: 0 });
  };

  const weakCardsCount = id ? getWeakCards(id).length : 0;
  const totalSessionCards = sessionStats.correct + sessionStats.incorrect;
  const accuracy = totalSessionCards > 0 
    ? Math.round((sessionStats.correct / totalSessionCards) * 100)
    : 0;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="px-5 pt-14 pb-3 flex items-center gap-3">
        <button onClick={() => navigate("/")} className="p-1 -ml-1">
          <ArrowLeft size={24} />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold truncate">{deck.name}</h1>
          <p className="text-muted-foreground text-xs">
            {index + 1} / {cards.length}
          </p>
        </div>
        {totalSessionCards > 0 && (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">정답률</p>
            <p className="text-sm font-bold text-accent">{accuracy}%</p>
          </div>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="px-5 mb-3">
        <div className="flex bg-secondary rounded-xl p-1 gap-1">
          <button
            onClick={() => setFilter("all")}
            className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors ${
              filter === "all" ? "bg-card text-foreground" : "text-muted-foreground"
            }`}
          >
            전체 ({deck.cards.length})
          </button>
          <button
            onClick={() => setFilter("weak")}
            className={`flex-1 py-2 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1.5 ${
              filter === "weak" ? "bg-card text-foreground" : "text-muted-foreground"
            }`}
          >
            <AlertCircle size={14} />
            복습 필요 ({weakCardsCount})
          </button>
        </div>
      </div>

      {/* Mode Toggle */}
      <div className="px-5 mb-4">
        <div className="flex bg-secondary rounded-xl p-1">
          <button
            onClick={() => { setMode("kr-to-en"); setFlipped(false); }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              mode === "kr-to-en" ? "bg-card text-foreground" : "text-muted-foreground"
            }`}
          >
            한글 → 영어
          </button>
          <button
            onClick={() => { setMode("en-to-kr"); setFlipped(false); }}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
              mode === "en-to-kr" ? "bg-card text-foreground" : "text-muted-foreground"
            }`}
          >
            영어 → 한글
          </button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="px-5 mb-6">
        <div className="h-1 bg-secondary rounded-full overflow-hidden">
          <div
            className="h-full bg-accent rounded-full transition-all duration-300"
            style={{ width: `${((index + 1) / cards.length) * 100}%` }}
          />
        </div>
      </div>

      {/* Flashcard */}
      <div className="flex-1 flex items-center justify-center px-5">
        {card ? (
          <div
            className="w-full max-w-sm aspect-[3/4] perspective-1000 cursor-pointer"
            onClick={() => setFlipped((f) => !f)}
          >
            <motion.div
              className="w-full h-full relative"
              style={{ transformStyle: "preserve-3d" }}
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
            >
              {/* Front */}
              <div
                className="absolute inset-0 ios-card flashcard-shadow flex flex-col items-center justify-center p-8 backface-hidden"
                style={{ backfaceVisibility: "hidden" }}
              >
                <p className="text-xs text-muted-foreground mb-4 uppercase tracking-wider">
                  {mode === "kr-to-en" ? "한글" : "English"}
                </p>
                <p className="text-3xl font-bold text-center leading-relaxed">
                  {front}
                </p>
                <p className="text-xs text-muted-foreground mt-8">
                  탭하여 정답 확인
                </p>
                
                {/* Card stats */}
                {(card.correctCount > 0 || card.incorrectCount > 0) && (
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-center gap-3 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Check size={12} className="text-accent" /> {card.correctCount || 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <X size={12} className="text-destructive" /> {card.incorrectCount || 0}
                    </span>
                  </div>
                )}
              </div>

              {/* Back */}
              <div
                className="absolute inset-0 ios-card flashcard-shadow flex flex-col items-center justify-center p-8"
                style={{
                  backfaceVisibility: "hidden",
                  transform: "rotateY(180deg)",
                }}
              >
                <p className="text-xs text-accent mb-4 uppercase tracking-wider font-medium">
                  {mode === "kr-to-en" ? "English" : "한글"}
                </p>
                <p className="text-3xl font-bold text-center leading-relaxed text-accent">
                  {back}
                </p>
                
                {/* Answer Buttons */}
                <div className="absolute bottom-6 left-6 right-6 flex gap-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAnswer(false);
                    }}
                    className="flex-1 bg-destructive/10 text-destructive py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-destructive/20 transition-colors"
                  >
                    <X size={18} />
                    틀림
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAnswer(true);
                    }}
                    className="flex-1 bg-accent/90 text-accent-foreground py-3 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 hover:bg-accent transition-colors"
                  >
                    <Check size={18} />
                    맞음
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        ) : (
          <div className="text-center">
            <p className="text-muted-foreground mb-4">학습할 카드가 없습니다</p>
            <button
              onClick={() => setFilter("all")}
              className="bg-secondary text-secondary-foreground px-6 py-3 rounded-xl font-semibold text-sm"
            >
              전체 단어장으로 돌아가기
            </button>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="px-5 py-8 flex items-center justify-center gap-6">
        <button
          onClick={prev}
          disabled={index === 0}
          className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center disabled:opacity-30"
        >
          <ChevronLeft size={24} />
        </button>
        <button
          onClick={shuffle}
          className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center"
        >
          <Shuffle size={20} />
        </button>
        <button
          onClick={reset}
          className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center"
        >
          <RotateCcw size={20} />
        </button>
        <button
          onClick={next}
          disabled={index === cards.length - 1}
          className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center disabled:opacity-30"
        >
          <ChevronRight size={24} />
        </button>
      </div>
    </div>
  );
}

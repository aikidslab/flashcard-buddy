import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getDeck, type FlashCard } from "@/lib/flashcard-store";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, RotateCcw, ChevronLeft, ChevronRight, Shuffle } from "lucide-react";

type Mode = "kr-to-en" | "en-to-kr";

export default function Study() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const deck = useMemo(() => (id ? getDeck(id) : undefined), [id]);

  const [mode, setMode] = useState<Mode>("kr-to-en");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [cards, setCards] = useState<FlashCard[]>([]);

  useEffect(() => {
    if (deck) setCards([...deck.cards]);
  }, [deck]);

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

  const toggleMode = () => {
    setFlipped(false);
    setMode((m) => (m === "kr-to-en" ? "en-to-kr" : "kr-to-en"));
  };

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
        {card && (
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
              </div>
            </motion.div>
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
          onClick={() => { setIndex(0); setFlipped(false); }}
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

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getDecks, deleteDeck, type Deck } from "@/lib/flashcard-store";
import { BookOpen, Trash2, Plus } from "lucide-react";
import BottomNav from "@/components/BottomNav";

export default function Index() {
  const [decks, setDecks] = useState<Deck[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    setDecks(getDecks());
  }, []);

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    deleteDeck(id);
    setDecks(getDecks());
  };

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <div className="px-5 pt-14 pb-3">
        <h1 className="text-3xl font-bold tracking-tight">단어장</h1>
      </div>

      {decks.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-5 mt-24 gap-4">
          <div className="w-20 h-20 rounded-full bg-secondary flex items-center justify-center">
            <BookOpen size={36} className="text-muted-foreground" />
          </div>
          <p className="text-muted-foreground text-center text-sm leading-relaxed">
            아직 단어장이 없습니다.<br />
            단어장 사진을 촬영하여 플래시카드를 만들어보세요.
          </p>
          <button
            onClick={() => navigate("/capture")}
            className="mt-2 bg-accent text-accent-foreground px-6 py-3 rounded-xl font-semibold text-sm"
          >
            사진으로 단어장 만들기
          </button>
        </div>
      ) : (
        <div className="px-5 space-y-3 mt-2">
          {decks.map((deck) => (
            <button
              key={deck.id}
              onClick={() => navigate(`/study/${deck.id}`)}
              className="w-full ios-card p-4 flex items-center justify-between text-left"
            >
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-base truncate">{deck.name}</h3>
                <p className="text-muted-foreground text-sm mt-0.5">
                  {deck.cards.length}개 단어
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={(e) => handleDelete(e, deck.id)}
                  className="p-2 text-muted-foreground hover:text-destructive transition-colors"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* FAB */}
      {decks.length > 0 && (
        <button
          onClick={() => navigate("/capture")}
          className="fixed bottom-24 right-5 w-14 h-14 bg-accent rounded-full flex items-center justify-center shadow-lg z-40"
        >
          <Plus size={28} className="text-accent-foreground" />
        </button>
      )}

      <BottomNav />
    </div>
  );
}

import {
  formatMeanings,
  mergeMeanings,
  mergeVocabularyEntries,
  normalizeEnglish,
  splitMeanings,
} from "./vocabulary";

export interface FlashCard {
  id: string;
  korean: string;
  english: string;
  meanings: string[];
  createdAt: number;
  // Study statistics
  correctCount: number;
  incorrectCount: number;
  lastStudied?: number;
  masteryLevel: "new" | "learning" | "mastered";
}

export interface Deck {
  id: string;
  name: string;
  cards: FlashCard[];
  createdAt: number;
}

const STORAGE_KEY = "flashcard-decks";

function normalizeCard(card: Partial<FlashCard>): FlashCard | null {
  const english = normalizeEnglish(card.english ?? "");
  const meanings = mergeMeanings(
    splitMeanings(card.meanings),
    splitMeanings(card.korean),
  );

  if (!english || meanings.length === 0) {
    return null;
  }

  return {
    id: card.id || generateId(),
    english,
    korean: formatMeanings(meanings),
    meanings,
    createdAt: card.createdAt ?? Date.now(),
    correctCount: card.correctCount ?? 0,
    incorrectCount: card.incorrectCount ?? 0,
    lastStudied: card.lastStudied,
    masteryLevel: card.masteryLevel ?? "new",
  };
}

function normalizeDeck(deck: Deck): Deck {
  const normalizedCards = mergeFlashCards(deck.cards);

  return {
    ...deck,
    id: deck.id || generateId(),
    createdAt: deck.createdAt ?? Date.now(),
    cards: normalizedCards,
  };
}

export function getDecks(): Deck[] {
  const raw = localStorage.getItem(STORAGE_KEY);

  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const decks = parsed
      .map((deck) => {
        if (!deck || typeof deck !== "object") return null;

        return normalizeDeck({
          id: typeof deck.id === "string" ? deck.id : generateId(),
          name:
            typeof deck.name === "string" && deck.name.trim()
              ? deck.name.trim()
              : `단어장 ${new Date().toLocaleDateString("ko-KR")}`,
          cards: Array.isArray(deck.cards) ? deck.cards : [],
          createdAt: typeof deck.createdAt === "number" ? deck.createdAt : Date.now(),
        });
      })
      .filter(Boolean) as Deck[];

    localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
    return decks;
  } catch (error) {
    console.error("Failed to read saved decks", error);
    return [];
  }
}

export function saveDeck(deck: Deck) {
  const decks = getDecks();
  decks.unshift(normalizeDeck(deck));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
}

export function deleteDeck(id: string) {
  const decks = getDecks().filter((d) => d.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
}

export function getDeck(id: string): Deck | undefined {
  return getDecks().find((d) => d.id === id);
}

export function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return Math.random().toString(36).substring(2, 10);
}

export function mergeFlashCards(cards: Array<Partial<FlashCard>>): FlashCard[] {
  const normalizedCards = cards
    .map((card) => normalizeCard(card))
    .filter(Boolean) as FlashCard[];

  const mergedEntries = mergeVocabularyEntries(
    normalizedCards.map((card) => ({
      english: card.english,
      meanings: card.meanings,
    })),
  );

  return mergedEntries.map((entry) => {
    const duplicatedCards = normalizedCards.filter(
      (card) => card.english.toLowerCase() === entry.english.toLowerCase(),
    );
    const originalCard = duplicatedCards[0];
    const correctCount = duplicatedCards.reduce((sum, card) => sum + (card.correctCount ?? 0), 0);
    const incorrectCount = duplicatedCards.reduce(
      (sum, card) => sum + (card.incorrectCount ?? 0),
      0,
    );
    const lastStudiedCandidates = duplicatedCards
      .map((card) => card.lastStudied)
      .filter((value): value is number => typeof value === "number");
    const lastStudied =
      lastStudiedCandidates.length > 0 ? Math.max(...lastStudiedCandidates) : undefined;
    const totalAnswers = correctCount + incorrectCount;
    const accuracy = totalAnswers > 0 ? correctCount / totalAnswers : 0;

    let masteryLevel: FlashCard["masteryLevel"] = "new";
    if (accuracy >= 0.8 && correctCount >= 3) {
      masteryLevel = "mastered";
    } else if (totalAnswers > 0) {
      masteryLevel = "learning";
    }

    return {
      id: originalCard?.id || generateId(),
      english: entry.english,
      meanings: entry.meanings,
      korean: formatMeanings(entry.meanings),
      createdAt: originalCard?.createdAt ?? Date.now(),
      correctCount,
      incorrectCount,
      lastStudied,
      masteryLevel,
    };
  });
}

export function updateCardStats(deckId: string, cardId: string, isCorrect: boolean) {
  const decks = getDecks();
  const deckIndex = decks.findIndex(d => d.id === deckId);
  if (deckIndex === -1) return;

  const cardIndex = decks[deckIndex].cards.findIndex(c => c.id === cardId);
  if (cardIndex === -1) return;

  const card = decks[deckIndex].cards[cardIndex];
  
  if (isCorrect) {
    card.correctCount = (card.correctCount || 0) + 1;
  } else {
    card.incorrectCount = (card.incorrectCount || 0) + 1;
  }
  
  card.lastStudied = Date.now();
  
  // Update mastery level
  const total = (card.correctCount || 0) + (card.incorrectCount || 0);
  const accuracy = total > 0 ? (card.correctCount || 0) / total : 0;
  
  if (accuracy >= 0.8 && (card.correctCount || 0) >= 3) {
    card.masteryLevel = "mastered";
  } else if (total > 0) {
    card.masteryLevel = "learning";
  } else {
    card.masteryLevel = "new";
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
}

export function getWeakCards(deckId: string): FlashCard[] {
  const deck = getDeck(deckId);
  if (!deck) return [];

  return deck.cards.filter(card => {
    // Cards with more incorrect than correct answers, or never studied
    const correct = card.correctCount || 0;
    const incorrect = card.incorrectCount || 0;
    
    return incorrect > correct || (correct === 0 && incorrect === 0);
  });
}

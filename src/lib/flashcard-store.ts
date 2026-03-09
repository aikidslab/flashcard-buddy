export interface FlashCard {
  id: string;
  korean: string;
  english: string;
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

export function getDecks(): Deck[] {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : [];
}

export function saveDeck(deck: Deck) {
  const decks = getDecks();
  decks.unshift(deck);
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
  return Math.random().toString(36).substring(2, 10);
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

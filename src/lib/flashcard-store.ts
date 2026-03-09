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

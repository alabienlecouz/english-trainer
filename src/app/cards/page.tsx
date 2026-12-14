import type { Metadata } from "next";
import { Flashcards } from "@/components/Flashcards";

export const metadata: Metadata = { title: "Flashcards" };

export default function CardsPage() {
  return <Flashcards />;
}

import { Connection } from "@/components/Connection";
import { SessionPicker } from "@/components/SessionPicker";

export default function Home() {
  return (
    <div className="animate-stage pt-6 sm:pt-12">
      <h1 className="max-w-2xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">Learn something new, in exam English.</h1>
      <p className="mt-4 max-w-xl text-lg text-muted">
        Read an article or watch a short video, answer five questions, then write a short essay and get it marked.
      </p>
      <Connection />
      <SessionPicker />
    </div>
  );
}

import Link from "next/link";
import Lab from "./Lab";

export default function Pets() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Choose your guide</h1>
      <p className="mt-2 mb-6 text-sm opacity-70">
        Pick a pet or add your own. Your choice stays in this browser.{" "}
        <Link href="/" className="underline">
          Back to the journey
        </Link>
      </p>
      <Lab />
    </main>
  );
}

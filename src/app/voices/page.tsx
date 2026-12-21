import type { Metadata } from "next";
import { CLIPS } from "../../../content/audio.generated";
import auditions from "../../../content/audio/auditions.json";
import { speechClip } from "@/audio/jobs";

export const metadata: Metadata = { title: "Pick the host's voice", robots: { index: false, follow: false } };

const plain = (line: string) => line.replace(/\[[^\]]+\]\s*/g, "");

/** A private page for choosing who voices the host. Not linked from the game. */
export default function VoicesPage() {
  const { voices, lines, model, stability } = auditions;
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-5 py-10">
      <h1 className="font-display text-4xl font-extrabold">Pick the host&apos;s voice</h1>
      <p className="text-mute text-lg">Same three lines, five voices. Tell Claude the name you like.</p>
      {voices.map((v) => (
        <section key={v.id} className="card flex flex-col gap-4 p-6">
          <h2 className="font-display text-gold text-2xl font-extrabold">
            {v.name} <span className="text-mute text-lg font-bold">{v.style}</span>
          </h2>
          {lines.map((line) => {
            const clip = speechClip(line, { id: v.id, model, stability });
            return (
              <div key={line} className="flex flex-col gap-2">
                <p>{plain(line)}</p>
                {CLIPS[clip] ? (
                  <audio controls preload="none" src={`/audio/${clip}.mp3`} className="w-full" />
                ) : (
                  <p className="text-coral font-bold">Not recorded yet</p>
                )}
              </div>
            );
          })}
        </section>
      ))}
    </main>
  );
}

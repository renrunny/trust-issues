"use client";

/** Who lives here, and who is winning. */

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { fetchRecords, type HouseAsk, type Profile, type Records } from "@/client/api";
import { AVATAR_COUNT, NAME_MAX } from "@/game/constants";
import { gameMeta } from "@/games/registry";
import { memberOf } from "@/components/cast/Character";
import { ErrorNote, Spinner } from "@/components/play/parts";
import { Avatar, cx, fmt, listNames } from "@/components/ui";
import { useHouse } from "@/hub/client/useHouse";
import { Crown } from "../art";
import { Wordmark } from "../brand";
import { HouseForm } from "../HouseForm";
import { Sheet } from "../phone/Sheet";
import "@/components/host/host.css";
import "@/components/play/play.css";
import "../phone/phone.css";
import "./home.css";

type Change = ReturnType<typeof useHouse>["change"];

/** Adding somebody, or changing a name or a character. */
function PersonForm({ person, others, change, onClose }: { person: Profile | null; others: Profile[]; change: Change; onClose: () => void }) {
  const worn = new Map(others.map((p) => [p.avatar, p.name]));
  const [name, setName] = useState(person?.name ?? "");
  const [avatar, setAvatar] = useState(() => person?.avatar ?? Array.from({ length: AVATAR_COUNT }, (_, i) => i).find((i) => !worn.has(i)) ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);

  const send = async (ask: HouseAsk) => {
    setBusy(true);
    setError("");
    const res = await change(ask);
    setBusy(false);
    if (res.ok) onClose();
    else setError(res.message);
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Everybody needs a name.");
    void send(person ? { do: "edit", id: person.id, name: name.trim(), avatar } : { do: "add", name: name.trim(), avatar });
  };

  return (
    <Sheet label={person ? person.name : "Somebody new"} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={save} noValidate>
        <h2 className="font-display flex items-center gap-3 text-3xl font-extrabold">
          <Avatar index={avatar} mood="happy" className="text-2xl" /> {person ? person.name : "Somebody new"}
        </h2>
        <label className="flex flex-col gap-1 text-lg font-bold">
          Name
          <input
            className="field"
            data-testid="person-name"
            value={name}
            maxLength={NAME_MAX}
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            onChange={(e) => {
              setName(e.target.value.slice(0, NAME_MAX));
              setError("");
            }}
          />
        </label>
        <div role="radiogroup" aria-label="Character" className="wardrobe">
          {Array.from({ length: AVATAR_COUNT }, (_, i) => (
            <button key={i} type="button" role="radio" aria-checked={i === avatar} aria-label={memberOf(i).name} className={cx("wardrobe-item", i === avatar && "is-mine")} onClick={() => setAvatar(i)}>
              <Avatar index={i} mood={i === avatar ? "happy" : "idle"} dim={worn.has(i) && i !== avatar} ring={i === avatar ? "var(--color-gold)" : undefined} />
              <span className="wardrobe-name">{worn.get(i) ?? memberOf(i).name}</span>
            </button>
          ))}
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="sticky bottom-0 flex flex-col gap-2">
          <button type="submit" data-testid="person-save" className="btn btn-gold btn-lg btn-block" disabled={busy}>
            {busy ? <Spinner /> : "Save"}
          </button>
          <button type="button" className="btn btn-block" onClick={onClose}>
            Back
          </button>
        </div>
        {person &&
          (sure ? (
            <div className="flex flex-col gap-2 rounded-2xl bg-black/30 p-3">
              <p className="text-lg">Remove {person.name} and all their wins? There is no undo.</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" data-testid="person-remove-yes" className="btn btn-danger" disabled={busy} onClick={() => void send({ do: "remove", id: person.id })}>
                  Yes, remove
                </button>
                <button type="button" className="btn" onClick={() => setSure(false)}>
                  No
                </button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-ghost btn-block text-alert" onClick={() => setSure(true)}>
              Remove from the house
            </button>
          ))}
      </form>
    </Sheet>
  );
}

/** The locks: a new passphrase, or the end of the house. Both ask for what only the family knows or decides. */
function KeysForm({ house, change, onClose }: { house: string; change: Change; onClose: () => void }) {
  const [tab, setTab] = useState<"pass" | "erase">("pass");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const erase = tab === "erase";
  const go = async (e: FormEvent) => {
    e.preventDefault();
    if (!pass) return setError("Type the passphrase first.");
    setBusy(true);
    setError("");
    const res = await change({ do: tab, pass });
    setBusy(false);
    if (res.ok) onClose();
    else setError(res.message);
  };
  return (
    <Sheet label="Passphrase" onClose={onClose}>
      <form className="flex flex-col gap-4 text-lg" onSubmit={(e) => void go(e)} noValidate>
        <h2 className="font-display text-3xl font-extrabold">{erase ? `Delete ${house}` : "New passphrase"}</h2>
        <p>
          {erase
            ? "Everybody who lives here and everything they have won is deleted. There is no undo."
            : "Every other device is signed out. Phones just tap their face again on the next game night."}
        </p>
        <label className="flex flex-col gap-1 font-bold">
          {erase ? "Your passphrase, to be sure" : "New passphrase"}
          <input
            className="field"
            data-testid="keys-pass"
            type="text"
            value={pass}
            maxLength={120}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => {
              setPass(e.target.value);
              setError("");
            }}
          />
        </label>
        {error && <ErrorNote>{error}</ErrorNote>}
        <button type="submit" data-testid="keys-go" className={cx("btn btn-lg btn-block", erase ? "btn-danger" : "btn-gold")} disabled={busy}>
          {busy ? <Spinner /> : erase ? "Delete the house" : "Change it"}
        </button>
        <button type="button" className="btn btn-block" onClick={onClose}>
          Back
        </button>
        <button
          type="button"
          className={cx("btn btn-ghost btn-block", !erase && "text-alert")}
          onClick={() => {
            setTab(erase ? "pass" : "erase");
            setPass("");
            setError("");
          }}
        >
          {erase ? "Change the passphrase instead" : "Delete the whole house"}
        </button>
      </form>
    </Sheet>
  );
}

function Tables({ records }: { records: Records }) {
  const rows = records.people
    .map((p) => {
      const mine = records.totals.filter((t) => t.profileId === p.id);
      return { ...p, played: mine.reduce((n, t) => n + t.played, 0), wins: mine.reduce((n, t) => n + t.wins, 0), crowns: mine.reduce((n, t) => n + t.crowns, 0) };
    })
    .sort((a, b) => b.crowns - a.crowns || b.wins - a.wins || a.name.localeCompare(b.name));
  const games = [...new Set(records.totals.map((t) => t.gameId))]
    .map((id) => {
      const all = records.totals.filter((t) => t.gameId === id);
      const wins = Math.max(...all.map((t) => t.wins));
      const fewest = gameMeta(id)?.scoring === "low";
      const best = all.reduce<{ who: string; best: number } | null>((top, t) => {
        const score = fewest ? t.low : t.best;
        return score !== null && (!top || (fewest ? score < top.best : score > top.best)) ? { who: t.profileId, best: score } : top;
      }, null);
      const name = (pid: string) => records.people.find((p) => p.id === pid)?.name ?? "Somebody";
      return { id, title: gameMeta(id)?.title ?? id, champs: wins > 0 ? all.filter((t) => t.wins === wins).map((t) => name(t.profileId)) : [], wins, best: best ? `${fmt(best.best)} by ${name(best.who)}` : null };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
  const anything = rows.some((r) => r.played > 0);
  if (!anything) return <p className="text-mute text-lg">No games on the books yet. Play one while the TV is signed in to this house, and it shows up here.</p>;
  return (
    <>
      <section className="card p-5" aria-labelledby="standings">
        <h2 id="standings" className="font-display mb-3 text-2xl font-extrabold">
          All-time standings
        </h2>
        <table className="records">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Played</th>
              <th scope="col">Won</th>
              <th scope="col">
                <Crown className="inline-block" />
                <span className="sr-only">Crowns</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>
                  <span className="flex min-w-0 items-center gap-2.5 font-bold">
                    <Avatar index={r.avatar} className="text-base" />
                    <span className="truncate">{r.name}</span>
                  </span>
                </td>
                <td>{r.played}</td>
                <td>{r.wins}</td>
                <td className="text-gold font-display font-extrabold">{r.crowns}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-mute mt-3 text-base">First place earns three crowns, second two, third one.</p>
      </section>

      <section className="card p-5" aria-labelledby="best-at">
        <h2 id="best-at" className="font-display mb-3 text-2xl font-extrabold">
          Who&apos;s best at what
        </h2>
        <ul className="flex flex-col">
          {games.map((g) => (
            <li key={g.id} className="flex flex-wrap items-baseline gap-x-3 border-t-2 border-white/10 py-2 text-lg first:border-0 first:pt-0">
              <span className="font-bold">{g.title}</span>
              <span className="ml-auto text-right">
                {g.champs.length ? `${listNames(g.champs)}, ${g.wins} ${g.wins === 1 ? "win" : "wins"}` : "Nobody yet"}
                {g.best && <span className="text-mute block text-base">Best score {g.best}</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-5" aria-labelledby="lately">
        <h2 id="lately" className="font-display mb-3 text-2xl font-extrabold">
          Lately
        </h2>
        <ul className="flex flex-col">
          {records.recent.map((r) => (
            <li key={`${r.gameId}:${r.at}`} className="border-t-2 border-white/10 py-2 text-lg first:border-0 first:pt-0">
              <span className="font-bold">{r.headline}</span>
              <span className="text-mute block text-base">
                {gameMeta(r.gameId)?.title ?? r.gameId}, {new Date(r.at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

export default function HousePage() {
  const { house, ready, change } = useHouse();
  const [records, setRecords] = useState<Records | null>(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<Profile | "new" | null>(null);
  const [keys, setKeys] = useState(false);
  const close = useCallback(() => setEdit(null), []);
  const closeKeys = useCallback(() => setKeys(false), []);

  // Asked again after every change to who lives here.
  useEffect(() => {
    if (!house) return;
    let cancelled = false;
    void fetchRecords().then((res) => {
      if (cancelled) return;
      if (res.ok) setRecords(res);
      setError(res.ok ? "" : res.message);
    });
    return () => {
      cancelled = true;
    };
  }, [house]);

  return (
    <div className="home-bg">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-5 pt-5 pb-10">
        <header className="flex items-center gap-3">
          <Link href="/" className="inline-flex min-h-12 items-center">
            <Wordmark className="text-[1.45rem] sm:text-3xl" />
          </Link>
        </header>
        {house === undefined ? (
          <Spinner className="self-center text-3xl" />
        ) : house === null ? (
          <section className="card flex flex-col gap-4 p-6">
            <h1 className="font-display text-3xl font-extrabold">Your house</h1>
            <p className="text-mute text-lg">{ready ? "Sign in to see who lives here and who is winning." : "Signing in isn't available right now. Every game can be played without it."}</p>
            {ready && <HouseForm submit={change} />}
          </section>
        ) : (
          <>
            <h1 className="font-display text-4xl font-extrabold">{house.name}</h1>
            <section className="flex flex-col gap-3" aria-label="Who lives here">
              <ul className="face-grid">
                {house.people.map((p) => (
                  <li key={p.id} className="flex">
                    {house.keeper ? (
                      <button type="button" className="face w-full" onClick={() => setEdit(p)} aria-label={`Change ${p.name}`}>
                        <Avatar index={p.avatar} />
                        <span className="face-name">{p.name}</span>
                      </button>
                    ) : (
                      <span className="face w-full" style={{ cursor: "default" }}>
                        <Avatar index={p.avatar} />
                        <span className="face-name">{p.name}</span>
                      </span>
                    )}
                  </li>
                ))}
                {house.keeper && (
                  <li className="flex">
                    <button type="button" data-testid="person-add" className="face w-full justify-center" onClick={() => setEdit("new")}>
                      <span aria-hidden className="font-display text-gold text-4xl leading-none">
                        +
                      </span>
                      <span className="face-name">Add</span>
                    </button>
                  </li>
                )}
              </ul>
              {!house.keeper && <p className="text-mute text-base">To change who lives here, sign in with the passphrase.</p>}
            </section>
            {error && <ErrorNote>{error}</ErrorNote>}
            {records ? <Tables records={records} /> : !error && <Spinner className="self-center text-3xl" />}
            <div className="flex flex-wrap gap-3">
              <button type="button" data-testid="house-leave" className="btn btn-ghost" onClick={() => void change({ do: "leave" })}>
                Sign out on this device
              </button>
              {house.keeper && (
                <button type="button" data-testid="house-keys" className="btn btn-ghost" onClick={() => setKeys(true)}>
                  Passphrase
                </button>
              )}
            </div>
          </>
        )}
      </main>
      {keys && house?.keeper && <KeysForm house={house.name} change={change} onClose={closeKeys} />}
      {edit && house && <PersonForm key={edit === "new" ? "new" : edit.id} person={edit === "new" ? null : edit} others={house.people.filter((p) => edit === "new" || p.id !== edit.id)} change={change} onClose={close} />}
    </div>
  );
}

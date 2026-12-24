"use client";

/** Signing in as a family: one name and one passphrase for everybody who lives here. */

import { useId, useState, type FormEvent } from "react";
import type { ApiResult, House, HouseAsk } from "@/client/api";
import { cx } from "@/components/ui";

export function HouseForm({
  submit,
  onDone,
  room,
  big,
}: {
  submit: (ask: HouseAsk) => Promise<ApiResult<{ house: House | null }>>;
  onDone?: (house: House | null) => void;
  /** The code of the room open on this TV, which then moves into the house. */
  room?: string;
  /** Sized for the TV. */
  big?: boolean;
}) {
  const [mode, setMode] = useState<"enter" | "create">("enter");
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = useId();
  const creating = mode === "create";

  async function go(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim() || !pass) {
      setError("Fill in both, please.");
      return;
    }
    setBusy(true);
    setError("");
    const res = await submit({ do: mode, name: name.trim(), pass, ...(room ? { room } : {}) });
    setBusy(false);
    if (!res.ok) setError(res.message);
    else onDone?.(res.house);
  }

  return (
    <form onSubmit={go} className={cx("flex flex-col", big ? "gap-4 text-[1.3rem]" : "gap-3 text-lg")} noValidate data-testid="house-form">
      <div className="tv-seg tv-seg-small" role="group" aria-label="New here?">
        {(
          [
            ["enter", "We have a house"],
            ["create", "Make a new one"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            data-testid={`house-mode-${key}`}
            onClick={() => {
              setMode(key);
              setError("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1 font-bold" htmlFor={`${id}-name`}>
        House name
        <input
          id={`${id}-name`}
          data-testid="house-name"
          className="field"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="The Smiths"
          maxLength={30}
          autoComplete="username"
          autoCapitalize="words"
          spellCheck={false}
        />
      </label>
      <label className="flex flex-col gap-1 font-bold" htmlFor={`${id}-pass`}>
        Passphrase
        <input
          id={`${id}-pass`}
          data-testid="house-pass"
          type="password"
          className="field"
          value={pass}
          onChange={(e) => setPass(e.target.value)}
          placeholder={creating ? "Something the family will remember" : ""}
          maxLength={100}
          autoComplete={creating ? "new-password" : "current-password"}
        />
      </label>
      {creating && (
        <p className="text-mute text-[0.9em]">At least six characters. There is no email and so no reset, so write it down somewhere.</p>
      )}
      {error && (
        <p role="alert" className="text-coral font-bold">
          {error}
        </p>
      )}
      <button type="submit" data-testid="house-submit" className="btn btn-gold btn-lg btn-block" disabled={busy}>
        {busy ? "One moment…" : creating ? "Make our house" : "Sign in"}
      </button>
    </form>
  );
}

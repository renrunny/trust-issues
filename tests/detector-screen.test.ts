import { describe, expect, it } from "vitest";
import { chairTakes } from "@/components/chair";
import { correction } from "@/components/host/Detector";
import { DETECTOR } from "@/game/constants";
import { judge } from "@/game/scoring";
import type { RoundView } from "@/game/types";

describe("what the Lie Detector's screens work out for themselves", () => {
  it("shows the chair earning exactly what the rules pay it", () => {
    for (const [mult, stake] of Object.entries(DETECTOR.stakes)) {
      for (const pts of [stake, stake * 2, stake * DETECTOR.onceOnly, stake * DETECTOR.onceOnly * 2]) {
        for (let players = 3; players <= 10; players++) {
          const participants = Array.from({ length: players }, (_, i) => `p${i}`);
          for (let wrong = 0; wrong < players; wrong++) {
            const calls = Object.fromEntries(participants.slice(1).map((id, i) => [id, i >= wrong]));
            const { earned } = judge({ participants, chair: "p0", truth: true, swore: true, calls, pts });
            const round = { participants, worth: pts * Number(mult), mult: Number(mult) } as Extract<RoundView, { kind: "detector" }>;
            expect(chairTakes(round, wrong)).toBe((earned.p0 ?? 0) * Number(mult));
          }
        }
      }
    }
  });

  it("puts a lie right where it went wrong", () => {
    const put = (said: string, really: string) => {
      const fix = correction(said, really);
      return fix && `${fix.before}[${fix.wrong}|${fix.right}]${fix.after}`;
    };
    expect(put("Rob has been on TV.", "Rob has never been on TV.")).toBe("Rob has [|never] been on TV.");
    expect(put("Maya came up with the lie “A MOIST TROUT”.", "Maya came up with the lie “SEVEN GEESE”.")).toBe("Maya came up with the lie “[A MOIST TROUT|SEVEN GEESE]”.");
    expect(put("No parcel ever went off in Ana's hands.", "A parcel went off in Ana's hands.")).toBe("[No parcel ever|A parcel] went off in Ana's hands.");
    expect(put("Everything here is different.", "Nothing about that was the same")).toBeNull();
  });
});

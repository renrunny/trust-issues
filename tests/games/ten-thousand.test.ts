import { it } from "vitest";
import { chanceOfBust, worthOfRolling, chanceToGet } from "@/games/ten-thousand/odds";
it("x", () => {
  let t = performance.now();
  for (let n=1;n<=6;n++) console.log(n, chanceOfBust(n));
  console.log("falls ms", performance.now()-t); t = performance.now();
  console.log(worthOfRolling(0,6), performance.now()-t); t = performance.now();
  console.log(chanceToGet(5000,6), chanceToGet(1000,6), chanceToGet(500,6), performance.now()-t);
  for (let n=1;n<=6;n++) { let s=50; while (s<10000 && worthOfRolling(s,n)>s) s+=50; console.log("bank from", n, s); }
});

/**
 * Letter runs nobody wants on a television. Refused politely and without
 * saying why. Server only: phones find out by trying.
 */

/** Not allowed anywhere in a clue. */
const ANYWHERE =
  "FUCK FUK FCUK FCK FUC FUQ PHUCK PHUK SHIT CUNT KUNT COCK KOCK DICK DIKS PENIS VAGIN PUSSY PUSY BOOB BEWB TITTY TITTI TITS NIGG NIGER NIGA NIGR NEGRO INJUN BEANER WETBA FAGG FAGO FAGI KKK NAZI HITLER HITLR HTLR HEIL SLUT WHORE SKANK DOUCH BITCH BIATCH BTCH BICH RAPIST PEDO MOLEST INCEST PORN SEXY SEXI SEXT SEXSE HORNY BONERS JIZZ JISM SEMEN SPERM ANUS TWAT WANK DILDO ORGASM CLIT KIKE GOOK CHINK DYKE TRANN RETARD RETRD SUICID LYNCH ASSHO GODDAM";

/** Not allowed as the whole clue. As part of a longer word (GRAPE, SPICY, COCOON, SQUAWK) they are fine. */
const WHOLE =
  "ASS ASSES ARSE TIT SEX SEXED RAPE RAPED RAPES RAPER RAPEY CUM CUMS FAG FAGS COON COONS SPIC SPICS SPIK HOMO HOMOS JAP JAPS PAKI PAKIS SQUAW JEW JEWS DYK DIK DIX COK KOK COX SHT SHYT ANAL ORGY ORGIES HOE HOES HOOKER THOT MILF VAG VAGS PERV PERVS PERVY NUDE NUDES ISIS JIHAD NOOSE BONER NIPPLE PISS PISSED DAMN TARD SPAZ MIDGET GYPSY LESBO LEZ KYS KMS";

/** Good clues that only look bad: a GHOST says BOOBOO, a CACTUS is THORNY, and somebody has to COOK. */
const INNOCENT = new Set("BOOBOO THORNY COOK SPEEDO RAPPER RAPPED".split(" "));

/** SHHIIT and FUUUCK are the same words with more feeling, so every letter may be drawn out. */
const drawnOut = (words: string): string =>
  words
    .split(" ")
    .map((w) => w.replace(/(.)\1*/g, (run, c: string) => `${c}{${run.length},}`))
    .join("|");
const bad = new RegExp(`${drawnOut(ANYWHERE)}|^(?:${drawnOut(WHOLE)})$`);

export const blocked = (clue: string): boolean => !INNOCENT.has(clue) && bad.test(clue);

import { and, eq } from "drizzle-orm";
import type { Context } from "hono";
import type { Db } from "../db/client.js";
import { user } from "../db/schema.js";
import { log } from "../log.js";
import { sendePush, type Fcm } from "../push.js";
import { aktivesKonto } from "../rechte.js";

// Push «laden_bestellung» an die bestellende Person, wenn ihr Konto aktiv ist und der Schalter pushLadenBestellung an ist. Titel und Text sind fest: nie Artikel, Betrag, Übergabe oder Name. Nach dem Commit aufrufen. Wirft nie; ohne Fcm entfällt alles
export async function pushBestellungBereit(
  { db, fcm, c }: { db: Db; fcm?: Fcm; c?: Context },
  opt: { abteilungId: string; bestellungId: string; userId: string },
): Promise<void> {
  if (!fcm) return;
  try {
    const [konto] = await db
      .select({ id: user.id })
      .from(user)
      .where(
        and(
          aktivesKonto(opt.abteilungId),
          eq(user.id, opt.userId),
          eq(user.pushLadenBestellung, true),
        ),
      );
    if (!konto) return;
    await sendePush({ db, fcm, c }, [konto.id], {
      typ: "laden_bestellung",
      id: opt.bestellungId,
      titel: "Deine Bestellung ist bereit",
      text: "Du findest sie im Lädeli unter «Meine Bestellungen».",
    });
  } catch {
    // Nur die Tatsache, nie die Meldung: Drizzles message trägt die SQL-Parameter
    log(c, { ereignis: "push" });
  }
}

import { inArray } from "drizzle-orm";
import type { TokenMessage } from "firebase-admin/messaging";
import type { Context } from "hono";
import type { Db } from "./db/client.js";
import { pushToken } from "./db/schema.js";
import { log } from "./log.js";

// Der Text steht unter dem Titel. Er trägt nie Chat-Inhalt oder Namen von Kindern: Der Push steht je nach Handy auf dem gesperrten Bildschirm
export type Push = {
  typ:
    | "chat"
    | "programm"
    | "mitteilung"
    | "plattform"
    | "laden_bestellung"
    | LagerPushTyp
    | TerminePushTyp;
  id: string;
  titel: string;
  text?: string;
};

// Was sendePush vom Messaging-Dienst von firebase-admin braucht; im Test eine Attrappe
export type Fcm = {
  sendEach(nachrichten: TokenMessage[]): Promise<{
    responses: { success: boolean; error?: { code?: string } }[];
  }>;
};

// sendEach nimmt höchstens 500 Nachrichten
const BLOCK = 500;

// Diese Codes meldet FCM, wenn das Token nicht mehr gilt (App deinstalliert, Token erneuert)
const ABGEMELDET = [
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
];

// Pushes des Lagers (#369): data.id ist die ID des Objekts; die App löst Lager und Ziel über GET /api/v1/lager/aufloesen/{typ}/{id} auf. Der Text trägt höchstens den Lagertitel (lager/benachrichtigung.ts)
export const LAGER_PUSH_TYPEN = [
  "lager_aufgabe",
  "lager_erwaehnung",
  "lager_pinnwand",
  "lager_eingang",
  "lager_einteilung",
  "lager_anwesenheit",
] as const;
export type LagerPushTyp = (typeof LAGER_PUSH_TYPEN)[number];

// Pushes der Termine (Epic #430, Gerüst #431): data.id ist die ID des Vorschlags oder der Raumanfrage. Der Text trägt höchstens den Vorschlagstitel; feste Titel stehen in termine/push-arten.ts. Die Kanäle «termine» und «raeume» legt die App an (Vorschlag, vom Nutzer zu bestätigen)
export const TERMINE_PUSH_TYPEN = [
  "termin_vorschlag",
  "termin_entscheid",
  "raum_anfrage",
  "raum_entscheid",
] as const;
export type TerminePushTyp = (typeof TERMINE_PUSH_TYPEN)[number];

export const PUSH_KANAL: Record<Push["typ"], string> = {
  chat: "chat",
  programm: "programme",
  // Mitteilung aus der Verwaltung: eigener Kanal, die App legt ihn an (data.id ist leer)
  mitteilung: "mitteilungen",
  // Informationssperre (#425) an die Entwickler: data.id ist die ID des Schalters; der Text nennt nur den Bereich
  plattform: "mitteilungen",
  // Bestellung im Lädeli bereit zur Übergabe (laden/push.ts): data.id ist die ID der Bestellung
  laden_bestellung: "laden",
  lager_aufgabe: "lager_aufgaben",
  lager_erwaehnung: "lager_mitteilungen",
  lager_pinnwand: "lager_mitteilungen",
  lager_eingang: "lager_mitteilungen",
  lager_einteilung: "lager_einteilung",
  lager_anwesenheit: "lager_einteilung",
  termin_vorschlag: "termine",
  termin_entscheid: "termine",
  raum_anfrage: "raeume",
  raum_entscheid: "raeume",
};

type Fehler = { code?: unknown; cause?: { code?: unknown } };

// Nur der Code: message enthält das Token, Drizzles message die SQL-Parameter
function meldeFehler(c: Context | undefined, fehler: unknown) {
  const f = (fehler ?? {}) as Fehler;
  const code = f.code ?? f.cause?.code;
  log(c, {
    ereignis: "push",
    code: typeof code === "string" ? code : undefined,
  });
}

// Wirft nie: Aufrufer pushen nach dem Speichern ihrer Änderung, ein Fehler hier darf sie nicht wiederholen lassen
// Ohne Fcm (kein Schlüssel des Dienstkontos) geht nichts hinaus
export async function sendePush(
  { db, fcm, c }: { db: Db; fcm?: Fcm; c?: Context },
  empfaenger: string[],
  { typ, id, titel, text }: Push,
): Promise<void> {
  if (!fcm) return;
  const kanal = PUSH_KANAL[typ];
  let tokens: string[];
  try {
    const zeilen = await db
      .select({ token: pushToken.token })
      .from(pushToken)
      .where(inArray(pushToken.userId, empfaenger));
    tokens = zeilen.map(({ token }) => token);
  } catch (fehler) {
    meldeFehler(c, fehler);
    return;
  }

  const abgemeldet: string[] = [];
  let gesendet = 0;
  for (let i = 0; i < tokens.length; i += BLOCK) {
    const block = tokens.slice(i, i + BLOCK);
    try {
      const { responses } = await fcm.sendEach(
        block.map((token): TokenMessage => ({
          token,
          notification: { title: titel, ...(text && { body: text }) },
          data: { typ, id },
          android: {
            priority: "high",
            notification: {
              sound: "default",
              channelId: kanal,
            },
          },
          apns: { payload: { aps: { sound: "default" } } },
        })),
      );
      responses.forEach((antwort, j) => {
        if (antwort.success) {
          gesendet++;
          return;
        }
        meldeFehler(c, antwort.error);
        if (ABGEMELDET.includes(antwort.error?.code ?? ""))
          abgemeldet.push(block[j]!);
      });
    } catch (fehler) {
      meldeFehler(c, fehler);
    }
  }

  // Für das Aktivitätsprotokoll (#637): nur die Art und die Zahl, nie Empfänger, Titel oder Text
  if (tokens.length > 0)
    log(undefined, { ereignis: "push_versand", typ, gesendet });
  if (abgemeldet.length === 0) return;
  try {
    await db.delete(pushToken).where(inArray(pushToken.token, abgemeldet));
  } catch (fehler) {
    meldeFehler(c, fehler);
  }
}

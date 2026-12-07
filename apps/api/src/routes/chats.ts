import {
  and,
  count,
  desc,
  eq,
  exists,
  gt,
  inArray,
  isNull,
  lt,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { bildUrl } from "../bild.js";
import type { Db } from "../db/client.js";
import { pushNeueNachricht } from "../chat.js";
import type { Fcm } from "../push.js";
import {
  chat,
  chatStatus,
  kind,
  kindZugang,
  nachricht,
  programm,
  profilbild,
  rolle,
  stufe,
  user,
} from "../db/schema.js";
import { programmStufen } from "../termine/stufen-sicht.js";
import { idempotenzSchluessel } from "../idempotenz.js";
import { eingabe } from "../eingabe.js";
import { ladeKindKontoEinstellung } from "../kind-konto.js";
import {
  chatFuerPerson,
  chatMitglieder,
  hatRolle,
  sichtbareNachrichten,
  stufenleitungDerStufen,
  type Person,
} from "../rechte.js";

const SEITE = 50;
const MAX_ZEICHEN = 2000;
const NACHRICHTEN_PRO_MINUTE = 20;
// Länge der Vorschau in der Chatliste
const LISTE_ZEICHEN = 120;

const pfadSchema = z.strictObject({ id: z.uuid() });
// Der Cursor ist die ID der ältesten bekannten Nachricht; UUIDv7 ordnet nach Zeit
const seiteSchema = z.strictObject({ vor: z.uuid().optional() });
// Eltern nennen nur die Stufe; eine SL zusätzlich das Elternteil. Mehr Felder, vor allem die SL einer Person, gibt es nicht (Mehr-Augen-Prinzip)
const direktSchema = z.strictObject({
  stufeId: z.uuid().toLowerCase(),
  elternUserId: z.uuid().toLowerCase().optional(),
});
const sendenSchema = z.strictObject({
  // Postgres lehnt NUL in text ab (22021); ohne Prüfung wäre das ein 500
  text: z
    .string()
    .trim()
    .min(1)
    .max(MAX_ZEICHEN)
    .refine((text) => !text.includes("\u0000")),
  programmId: z.uuid().toLowerCase().optional(),
});

// Eine Familie sind die Kinder mit denselben Elternkonten: Geschwister zählen einmal, zwei Elternteile eines Kindes auch
function zaehleFamilien(zeilen: { kindId: string; userId: string }[]) {
  const jeKind = new Map<string, string[]>();
  for (const { kindId, userId } of zeilen) {
    jeKind.set(kindId, [...(jeKind.get(kindId) ?? []), userId]);
  }
  return new Set([...jeKind.values()].map((ids) => ids.sort().join())).size;
}

// Auch in den Importen ohne node:* und process: Die App prüft diese Datei über AppType
export function erstelleChatRouten({ db, fcm }: { db: Db; fcm?: Fcm }) {
  // Nur Programme der Stufe (Stufen-Tag): Sonst landete der Titel eines fremden Termins im Chat
  const fuerElternDerStufe = (stufeId: string, abteilungId: string) =>
    and(
      eq(programm.abteilungId, abteilungId),
      exists(
        db
          .select({ eins: sql`1` })
          .from(programmStufen)
          .where(
            and(
              eq(programmStufen.programmId, programm.id),
              eq(programmStufen.stufeId, stufeId),
            ),
          ),
      ),
    );

  // Fremde, sichtbare Nachrichten nach gelesen_bis; ohne Zeile ist alles ungelesen, was die Person sehen darf. Nur Chats, in denen die Person Mitglied ist (sichtbareNachrichten)
  // shortcut: Der Zähler wird bei jedem Abruf neu gezählt und die App fragt per Polling nach (Liste alle 30 s, offener Chat alle 5 s); auf SSE oder WebSocket umstellen, erst wenn Polling spürbar stört
  const ungeleseneJeChat = (person: Person) => {
    const n = sichtbareNachrichten(db, person);
    return db
      .select({ chatId: n.chatId, anzahl: count() })
      .from(n)
      .leftJoin(
        chatStatus,
        and(eq(chatStatus.chatId, n.chatId), eq(chatStatus.userId, person.id)),
      )
      .where(
        and(
          ne(n.autorId, person.id),
          or(
            isNull(chatStatus.gelesenBis),
            gt(n.erstelltAm, chatStatus.gelesenBis),
          ),
        ),
      )
      .groupBy(n.chatId)
      .orderBy(n.chatId);
  };

  return (
    new Hono<{ Variables: { person: Person } }>()
      // Nur Zahlen für Zähler und Widget (#847): keine Vorschau, kein Name; Chats ohne ungelesene Nachricht fehlen
      .get("/ungelesen", async (c) => {
        const chats = (await ungeleseneJeChat(c.get("person"))).map(
          ({ chatId, anzahl }) => ({ id: chatId, ungelesen: anzahl }),
        );
        return c.json({
          anzahl: chats.reduce((summe, k) => summe + k.ungelesen, 0),
          chats,
        });
      })
      .get("/", async (c) => {
        const person = c.get("person");
        const mitglieder = chatMitglieder(db, person.abteilungId);
        const eltern = alias(user, "eltern");
        const chats = await db
          .select({
            id: chat.id,
            typ: chat.typ,
            stufe: { id: stufe.id, name: stufe.name, kuerzel: stufe.kuerzel },
            eltern: {
              id: eltern.id,
              name: eltern.name,
              ceviName: eltern.ceviName,
            },
          })
          .from(chat)
          .innerJoin(mitglieder, eq(mitglieder.chatId, chat.id))
          .innerJoin(stufe, eq(stufe.id, chat.stufeId))
          .leftJoin(eltern, eq(eltern.id, chat.elternUserId))
          .where(eq(mitglieder.userId, person.id))
          // Gruppenchats vor Einzelchats («stufe» sortiert nach «direkt»), dann nach Stufe und Elternteil
          .orderBy(desc(chat.typ), stufe.name, eltern.name, chat.id);
        const ungelesen = await ungeleseneJeChat(person);
        const n = sichtbareNachrichten(db, person);
        // Je Chat die neueste Nachricht, die die Person sieht (UUIDv7 ordnet nach Zeit). Der Text wird in der Datenbank gekürzt, nie ganz geladen
        const letzte = await db
          .selectDistinctOn([n.chatId], {
            chatId: n.chatId,
            text: sql<string>`left(${n.text}, ${LISTE_ZEICHEN})`,
            erstelltAm: n.erstelltAm,
            autor: { id: user.id, name: user.name, ceviName: user.ceviName },
          })
          .from(n)
          .innerJoin(user, eq(user.id, n.autorId))
          .orderBy(n.chatId, desc(n.id));
        const letzteJeChat = new Map(
          letzte.map(({ chatId, ...l }) => [
            chatId,
            { ...l, eigene: l.autor.id === person.id },
          ]),
        );
        // Wer mitliest, steht in jedem Chat der Stufe: Im Gruppenchat die Liste «Stufenleitung», im Einzelchat der Kopf
        const leitung =
          chats.length === 0
            ? []
            : await stufenleitungDerStufen(db, person.abteilungId, [
                ...new Set(chats.map((k) => k.stufe.id)),
              ]);
        // Jede Person dieser Liste darf man auch über GET /personen/:id/bild sehen, darum keine zweite Prüfung
        const bilder = new Map(
          (
            await db
              .select({ id: profilbild.userId, bildUrl })
              .from(profilbild)
              .where(
                inArray(profilbild.userId, [
                  ...chats.flatMap((k) => (k.eltern?.id ? [k.eltern.id] : [])),
                  ...leitung.map((l) => l.id),
                  ...letzte.map((l) => l.autor.id),
                ]),
              )
          ).map((b) => [b.id, b.bildUrl]),
        );
        const mitBild = <T extends { id: string }>(p: T) => ({
          ...p,
          bildUrl: bilder.get(p.id) ?? null,
        });
        const letzteMitBild = (l: ReturnType<typeof letzteJeChat.get>) =>
          l ? { ...l, autor: mitBild(l.autor) } : null;
        // Vornamen der Kinder (F-50): nur im Einzelchat und nur für die SL dieser Stufe
        const einzelAlsSl = chats.filter(
          (k) =>
            k.typ === "direkt" && hatRolle(person, k.stufe.id, "stufenleitung"),
        );
        const kinder =
          einzelAlsSl.length === 0
            ? []
            : await db
                .select({
                  elternId: kindZugang.userId,
                  stufeId: kind.stufeId,
                  vorname: kind.vorname,
                })
                .from(kind)
                .innerJoin(kindZugang, eq(kindZugang.kindId, kind.id))
                .where(
                  and(
                    eq(kind.abteilungId, person.abteilungId),
                    isNull(kind.inaktivSeit),
                    eq(kindZugang.eigen, false),
                    inArray(
                      kind.stufeId,
                      einzelAlsSl.map((k) => k.stufe.id),
                    ),
                    inArray(
                      kindZugang.userId,
                      einzelAlsSl.flatMap((k) =>
                        k.eltern?.id ? [k.eltern.id] : [],
                      ),
                    ),
                  ),
                )
                .orderBy(kind.vorname, kind.id);
        // Das Konto eines Kindes erfährt nichts über andere Familien, auch keine Zahl
        const gruppenIds = person.kindId
          ? []
          : chats.filter((k) => k.typ === "stufe").map((k) => k.id);
        const familien =
          gruppenIds.length === 0
            ? []
            : await db
                .select({
                  chatId: chat.id,
                  kindId: kind.id,
                  userId: kindZugang.userId,
                })
                .from(chat)
                .innerJoin(mitglieder, eq(mitglieder.chatId, chat.id))
                .innerJoin(
                  kindZugang,
                  and(
                    eq(kindZugang.userId, mitglieder.userId),
                    eq(kindZugang.eigen, false),
                  ),
                )
                .innerJoin(
                  kind,
                  and(
                    eq(kind.id, kindZugang.kindId),
                    eq(kind.stufeId, chat.stufeId),
                    eq(kind.abteilungId, person.abteilungId),
                    isNull(kind.inaktivSeit),
                  ),
                )
                .where(inArray(chat.id, gruppenIds));
        // Dieselbe Bedingung wie beim Senden (KIND_CHAT_NUR_LESEN): Die App blendet damit das Eingabefeld aus
        let darfSchreiben = true;
        if (person.kindId) {
          const einstellung = await ladeKindKontoEinstellung(
            db,
            person.abteilungId,
          );
          darfSchreiben =
            einstellung.erlaubt && einstellung.chat === "schreiben";
        }
        return c.json({
          chats: chats.map(({ eltern: e, ...k }) => ({
            ...k,
            darfSchreiben,
            ...(gruppenIds.includes(k.id) && {
              familienZahl: zaehleFamilien(
                familien.filter((f) => f.chatId === k.id),
              ),
            }),
            ...(einzelAlsSl.some((s) => s.id === k.id) && {
              kinder: kinder
                .filter((x) => x.elternId === e?.id && x.stufeId === k.stufe.id)
                .map(({ vorname }) => ({ vorname })),
            }),
            ungelesen: ungelesen.find((u) => u.chatId === k.id)?.anzahl ?? 0,
            letzteNachricht: letzteMitBild(letzteJeChat.get(k.id)),
            // Der Join liefert bei Gruppenchats ein Objekt aus null
            eltern: e && e.id ? mitBild(e) : null,
            stufenleitung: leitung
              .filter((l) => l.stufeId === k.stufe.id)
              .map(({ id, name, ceviName }) => mitBild({ id, name, ceviName })),
          })),
        });
      })
      // Idempotent: Der Einzelchat eines Elternteils in einer Stufe entsteht beim ersten Aufruf, danach liefert die Route denselben
      .post("/direkt", eingabe("json", direktSchema), async (c) => {
        const person = c.get("person");
        const { stufeId, elternUserId } = c.req.valid("json");
        const istSl = hatRolle(person, stufeId, "stufenleitung");
        // Eine SL nennt das Elternteil, ein Elternteil kann nur sich selbst meinen; ein fremder Name ist wie ein fremder Chat
        if (istSl && !elternUserId) throw new HTTPException(400);
        if (!istSl && elternUserId && elternUserId !== person.id) {
          throw new HTTPException(404);
        }
        const ziel = istSl ? elternUserId! : person.id;
        // Kein Fremdschlüssel sichert die Abteilung; und eine unbekannte ID wäre sonst ein 500. Eine SL ist nie das Elternteil: Der Chat bliebe sonst ein Kanal unter SL
        const [stufeZeile, zielZeile, zielIstSl] = await Promise.all([
          db
            .select({ id: stufe.id })
            .from(stufe)
            .where(
              and(
                eq(stufe.id, stufeId),
                eq(stufe.abteilungId, person.abteilungId),
              ),
            ),
          db
            .select({ id: user.id })
            .from(user)
            .where(
              and(eq(user.id, ziel), eq(user.abteilungId, person.abteilungId)),
            ),
          db
            .select({ id: rolle.userId })
            .from(rolle)
            .where(
              and(
                eq(rolle.userId, ziel),
                eq(rolle.stufeId, stufeId),
                eq(rolle.typ, "stufenleitung"),
              ),
            ),
        ]);
        if (!stufeZeile[0] || !zielZeile[0]) throw new HTTPException(404);
        if (istSl && zielIstSl[0]) throw new HTTPException(404);

        // Zeile anlegen oder finden; ob beide Seiten Mitglied sind, entscheidet danach die abgeleitete Mitgliedschaft (rechte.ts), nicht ein zweites Regelwerk hier
        const [neu] = await db
          .insert(chat)
          .values({
            abteilungId: person.abteilungId,
            typ: "direkt",
            stufeId,
            elternUserId: ziel,
          })
          .onConflictDoNothing()
          .returning({ id: chat.id });
        const [bestehend] = neu
          ? [neu]
          : await db
              .select({ id: chat.id })
              .from(chat)
              .where(
                and(
                  eq(chat.typ, "direkt"),
                  eq(chat.stufeId, stufeId),
                  eq(chat.elternUserId, ziel),
                ),
              );
        // Nur im Wettlauf mit dem Aufräumen einer gleichzeitigen, unzulässigen Anfrage derselben Paarung
        if (!bestehend) throw new HTTPException(404);
        const chatId = bestehend.id;
        const mitglieder = chatMitglieder(db, person.abteilungId);
        const vorhanden = await db
          .select({ userId: mitglieder.userId })
          .from(mitglieder)
          .where(
            and(
              eq(mitglieder.chatId, chatId),
              inArray(mitglieder.userId, [person.id, ziel]),
            ),
          );
        // Die SL ist selbst Mitglied (SL-Zweig), das Elternteil über sein Kind in der Stufe
        if (
          new Set(vorhanden.map((v) => v.userId)).size !==
          new Set([person.id, ziel]).size
        ) {
          // Eine Zeile, die wir eben angelegt haben, ohne dass jemand Zugang hat, bleibt nicht liegen
          if (neu) await db.delete(chat).where(eq(chat.id, chatId));
          throw new HTTPException(404);
        }
        return c.json({ id: chatId });
      })
      // Neueste zuerst; naechster ist der Cursor für ältere Nachrichten, null am Anfang des Verlaufs
      .get(
        "/:id/nachrichten",
        eingabe("param", pfadSchema),
        eingabe("query", seiteSchema),
        async (c) => {
          const person = c.get("person");
          const { id } = c.req.valid("param");
          const { vor } = c.req.valid("query");
          const eigener = await chatFuerPerson(db, person, id);
          if (!eigener) throw new HTTPException(404);
          const n = sichtbareNachrichten(db, person);
          const zeilen = await db
            .select({
              id: n.id,
              text: n.text,
              erstelltAm: n.erstelltAm,
              autor: {
                id: user.id,
                name: user.name,
                ceviName: user.ceviName,
                // Wer den Namen sieht, bekommt den Pfad zum Bild; die Route dahinter prüft es noch einmal
                bildUrl,
                // Nur diese eine Rolle und nur für die Stufe des Chats: Für Eltern und Leitende gibt es kein Kennzeichen
                stufenleitung: exists(
                  db
                    .select({ eins: sql`1` })
                    .from(rolle)
                    .where(
                      and(
                        eq(rolle.userId, n.autorId),
                        eq(rolle.stufeId, eigener.stufeId),
                        eq(rolle.typ, "stufenleitung"),
                      ),
                    ),
                ),
              },
              // Verschwindet ein Programm aus der Elternsicht, verschwindet auch sein Titel aus dem Chat
              programm: { id: programm.id, titel: programm.titel },
            })
            .from(n)
            .innerJoin(user, eq(user.id, n.autorId))
            .leftJoin(profilbild, eq(profilbild.userId, n.autorId))
            .leftJoin(
              programm,
              and(
                eq(programm.id, n.programmId),
                fuerElternDerStufe(eigener.stufeId, person.abteilungId),
              ),
            )
            .where(and(eq(n.chatId, id), vor ? lt(n.id, vor) : undefined))
            .orderBy(desc(n.id))
            .limit(SEITE + 1);
          const seite = zeilen.slice(0, SEITE);
          return c.json({
            nachrichten: seite.map((zeile) => ({
              ...zeile,
              eigene: zeile.autor.id === person.id,
            })),
            naechster:
              zeilen.length > SEITE
                ? (seite[seite.length - 1]?.id ?? null)
                : null,
          });
        },
      )
      // Setzt gelesen_bis auf die Serverzeit und nie zurück; Lesebestätigungen für andere gibt es nicht (nicht Teil von V1)
      .put("/:id/gelesen", eingabe("param", pfadSchema), async (c) => {
        const person = c.get("person");
        const { id } = c.req.valid("param");
        if (!(await chatFuerPerson(db, person, id))) {
          throw new HTTPException(404);
        }
        await db
          .insert(chatStatus)
          .values({ chatId: id, userId: person.id, gelesenBis: sql`now()` })
          .onConflictDoUpdate({
            target: [chatStatus.chatId, chatStatus.userId],
            set: {
              gelesenBis: sql`greatest(${chatStatus.gelesenBis}, excluded.gelesen_bis)`,
            },
          });
        return c.body(null, 204);
      })
      .post(
        "/:id/nachrichten",
        idempotenzSchluessel(db),
        eingabe("param", pfadSchema),
        eingabe("json", sendenSchema),
        async (c) => {
          const person = c.get("person");
          const { id } = c.req.valid("param");
          const { text, programmId } = c.req.valid("json");
          const eigener = await chatFuerPerson(db, person, id);
          if (!eigener) throw new HTTPException(404);
          // Das Konto eines Kindes schreibt nur, wenn die Abteilung es erlaubt hat (#644); Mitglied ist es auch beim Lesen
          if (person.kindId) {
            const einstellung = await ladeKindKontoEinstellung(
              db,
              person.abteilungId,
            );
            if (!einstellung.erlaubt || einstellung.chat !== "schreiben") {
              return c.json(
                {
                  code: "KIND_CHAT_NUR_LESEN",
                  message: "Dein Konto darf im Chat nur lesen.",
                },
                403,
              );
            }
          }
          if (programmId) {
            const [zeile] = await db
              .select({ id: programm.id })
              .from(programm)
              .where(
                and(
                  eq(programm.id, programmId),
                  fuerElternDerStufe(eigener.stufeId, person.abteilungId),
                ),
              );
            if (!zeile) throw new HTTPException(400);
          }
          const neu = await db.transaction(async (tx) => {
            // Sperre pro Person: Gleichzeitige Anfragen zählen sonst alle denselben Stand
            await tx.execute(
              sql`select pg_advisory_xact_lock(hashtextextended(${person.id}, 0))`,
            );
            const [{ anzahl }] = await tx
              .select({ anzahl: count() })
              .from(nachricht)
              .where(
                and(
                  eq(nachricht.autorId, person.id),
                  gt(nachricht.erstelltAm, sql`now() - interval '1 minute'`),
                ),
              );
            if (anzahl >= NACHRICHTEN_PRO_MINUTE) {
              throw new HTTPException(429);
            }
            const [zeile] = await tx
              .insert(nachricht)
              .values({
                chatId: id,
                autorId: person.id,
                text,
                programmId: programmId ?? null,
              })
              .returning({ id: nachricht.id });
            return zeile;
          });
          await pushNeueNachricht(
            { db, fcm, c },
            { chatId: id, abteilungId: person.abteilungId, autorId: person.id },
          );
          return c.json(neu, 201);
        },
      )
  );
}

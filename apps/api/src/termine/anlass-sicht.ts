import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { Db } from "../db/client.js";
import { anlass, programm } from "../db/schema.js";
import {
  rolleErlaubt,
  rolleErlaubtSql,
  sichtbarkeitAusSpalten,
  sichtbarkeitFilter,
  type Sichtbarkeit,
  type SichtPerson,
  type SichtRollen,
} from "../sichtbarkeit.js";

// Sicht und Frist eines Anlasses (#443): wer ihn sehen und sich anmelden darf und ob die Anmeldung offen ist. Die Abfragen der Routen und von «Mein Kalender» (#435) benutzen dieselben Ausdrücke.

// Der Termin ist vorbei, wenn sein Ende (bei Ganztägigen: das Ende des letzten Tages, Schweizer Zeit) erreicht ist
export const terminVorbei = sql<boolean>`coalesce(${programm.ende}, (${programm.tagBis} + 1)::timestamp at time zone 'Europe/Zurich') <= now()`;

export type AnmeldungStatus =
  | "noch_nicht_offen"
  | "offen"
  | "frist_vorbei"
  | "geschlossen"
  | "abgesagt"
  | "vorbei";

// Der Stand der Anmeldung nach der Uhr der Datenbank; treffen mehrere Gründe zu, zählt der erste. «is not false»: Ein Termin ohne Ende ist nie offen. Braucht anlass und programm im FROM
export const anmeldungStatusSql = sql<AnmeldungStatus>`(case when ${programm.status} = 'abgesagt' then 'abgesagt' when ${terminVorbei} is not false then 'vorbei' when not ${anlass.anmeldungOffen} then 'geschlossen' when ${anlass.anmeldungAb} > now() then 'noch_nicht_offen' when ${anlass.frist} <= now() then 'frist_vorbei' else 'offen' end)`;

// Nur dann lässt sich an- und abmelden
export const anmeldungOffenSql = sql<boolean>`(${anmeldungStatusSql} = 'offen')`;

// Wer den Anlass sehen darf, darf sich anmelden. Die Regeln der Sichtbarkeit (sichtbarkeit.ts) gelten für die eigenen Tags; dazu sehen Eltern einen Anlass mit Tags auch, wenn ein Tag die Stufe eines ihrer aktiven Kinder ist (Annahme A1 wie in «Mein Kalender»), ausser der Anlass schränkt diese Stufe auf Rollen ohne die Teilnehmenden ein (#844). Braucht anlass im FROM
export function anlassSichtbar(person: SichtPerson): SQL {
  const eigene = sichtbarkeitFilter(person, {
    abteilungId: anlass.abteilungId,
    sichtbarkeit: anlass.sichtbarkeit,
    sichtbarkeitTags: anlass.sichtbarkeitTags,
    sichtbarkeitRollen: anlass.sichtbarkeitRollen,
  });
  return sql`(${eigene} or (${anlass.abteilungId} = ${person.abteilungId} and ${anlass.sichtbarkeit} = 'tags' and exists (select 1 from kind_zugang as sicht_ke inner join kind as sicht_kind on sicht_kind.id = sicht_ke.kind_id where sicht_ke.user_id = ${person.id} and sicht_kind.abteilung_id = ${anlass.abteilungId} and sicht_kind.inaktiv_seit is null and sicht_kind.stufe_id = any(${anlass.sichtbarkeitTags}) and ${rolleErlaubtSql(anlass.sichtbarkeitRollen, sql`sicht_kind.stufe_id::text`, sql`'teilnehmende'::text`)})))`;
}

// Zielgruppe (#844): für wen die Person anmelden darf. Sich selbst, wenn die eigenen Tags passen (bei «angemeldet» und «oeffentlich» jede Person der Abteilung); anders als bei der Sicht gilt die Abteilungsleitung hier nicht von selbst. Braucht anlass im FROM
export function selbstInZielgruppe(person: SichtPerson): SQL {
  return sichtbarkeitFilter(
    { ...person, abteilungsleitung: false, entwickler: false },
    {
      abteilungId: anlass.abteilungId,
      sichtbarkeit: anlass.sichtbarkeit,
      sichtbarkeitTags: anlass.sichtbarkeitTags,
      sichtbarkeitRollen: anlass.sichtbarkeitRollen,
    },
  );
}

// Ein verbundenes Kind gehört zur Zielgruppe, wenn der Anlass für alle Angemeldeten oder öffentlich ist oder seine Stufe unter den Tags steht und dort die Teilnehmenden zugelassen sind (wie die Sicht der Eltern oben)
export function kindInZielgruppe(sicht: Sichtbarkeit, stufeId: string) {
  if (sicht.art !== "tags") return true;
  const rollen: SichtRollen = sicht.rollen ?? {};
  return (
    sicht.tagIds.includes(stufeId) &&
    rolleErlaubt(
      Object.hasOwn(rollen, stufeId) ? rollen[stufeId] : undefined,
      "teilnehmende",
    )
  );
}

// Die Person selbst oder eines ihrer Kinder ist angemeldet. Braucht anlass im FROM
export const angemeldetSql = (userId: string) =>
  sql<boolean>`exists (select 1 from anlass_anmeldung as m where m.anlass_id = ${anlass.id} and m.status = 'angemeldet' and ((m.kind_id is null and m.user_id = ${userId}) or m.kind_id in (select ke.kind_id from kind_zugang as ke where ke.user_id = ${userId})))`;

export type AnlassInfo = {
  id: string;
  anmeldeschluss: Date | null;
  anmeldungOffen: boolean;
  angemeldet: boolean;
  anmeldungStatus: AnmeldungStatus;
  anmeldungAb: Date | null;
  // Nur die Person selbst und ihre Kinder, nie andere: angemeldet von möglichen (Zielgruppe)
  anmeldungen: number;
  teilnehmendeZahl: number;
  kinder: { id: string; vorname: string; angemeldet: boolean }[];
};

// Der Anlass zu jedem Termin der Seite («Mein Kalender», #435), wenn die Person ihn sehen darf: eine Abfrage für alle Termine. «angemeldet» heisst: Die Person selbst oder eines ihrer Kinder ist angemeldet
export async function ladeAnlassInfos(
  db: Db,
  person: SichtPerson & { kindId?: string },
  programmIds: string[],
) {
  const karte = new Map<string, AnlassInfo>();
  if (programmIds.length === 0) return karte;
  const zeilen = await db
    .select({
      programmId: anlass.programmId,
      id: anlass.id,
      anmeldeschluss: anlass.frist,
      anmeldungOffen: anmeldungOffenSql,
      anmeldungStatus: anmeldungStatusSql,
      anmeldungAb: anlass.anmeldungAb,
      sichtbarkeit: anlass.sichtbarkeit,
      sichtbarkeitTags: anlass.sichtbarkeitTags,
      sichtbarkeitRollen: anlass.sichtbarkeitRollen,
      selbst: selbstInZielgruppe(person),
      selbstAngemeldet: sql<boolean>`exists (select 1 from anlass_anmeldung as s where s.anlass_id = ${anlass.id} and s.status = 'angemeldet' and s.kind_id is null and s.user_id = ${person.id})`,
      // Die eigenen aktiven Kinder mit ihrem Stand; die Zielgruppe filtert kindInZielgruppe unten
      eigeneKinder: sql<
        {
          id: string;
          vorname: string;
          stufeId: string;
          angemeldet: boolean;
        }[]
      >`coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'vorname', k.vorname, 'stufeId', k.stufe_id, 'angemeldet', exists (select 1 from anlass_anmeldung as a where a.anlass_id = ${anlass.id} and a.kind_id = k.id and a.status = 'angemeldet')) order by k.vorname, k.id) from kind_zugang as kz inner join kind as k on k.id = kz.kind_id where kz.user_id = ${person.id} and k.abteilung_id = ${person.abteilungId} and k.inaktiv_seit is null), '[]'::jsonb)`,
      angemeldet: angemeldetSql(person.id),
    })
    .from(anlass)
    .innerJoin(programm, eq(programm.id, anlass.programmId))
    .where(
      and(
        inArray(anlass.programmId, programmIds),
        eq(anlass.abteilungId, person.abteilungId),
        anlassSichtbar(person),
      ),
    );
  for (const zeile of zeilen) {
    const {
      programmId,
      sichtbarkeit,
      sichtbarkeitTags,
      sichtbarkeitRollen,
      selbst,
      selbstAngemeldet,
      eigeneKinder,
      ...info
    } = zeile;
    const sicht = sichtbarkeitAusSpalten({
      sichtbarkeit,
      sichtbarkeitTags,
      sichtbarkeitRollen,
    });
    const kinder = eigeneKinder
      .filter((k) => kindInZielgruppe(sicht, k.stufeId))
      .map(({ id, vorname, angemeldet }) => ({ id, vorname, angemeldet }));
    // Ein Kind mit eigenem Konto meldet sich als Kind an, nie als Person
    const alsPerson = selbst && !person.kindId;
    karte.set(programmId, {
      ...info,
      anmeldungen:
        kinder.filter((k) => k.angemeldet).length +
        (alsPerson && selbstAngemeldet ? 1 : 0),
      teilnehmendeZahl: kinder.length + (alsPerson ? 1 : 0),
      kinder,
    });
  }
  return karte;
}

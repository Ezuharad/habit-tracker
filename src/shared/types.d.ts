// The data model (data.json) and what the Scriptable side gives the page.

/** A local calendar day, "2026-11-20". */
export type Ymd = string;
export type Per = "day" | "week" | "month";

/** What a habit's quota is, from a day on (until the next one in the list). */
export interface Quota {
  from: Ymd;
  /** Times, minutes, or the custom unit. 0 only for habits to break. */
  amount: number;
  per: Per;
  /** "30m a day, 3 days a week" (only to build): how much makes a day count. `amount` is then days, and `per` "week". */
  each?: number;
}
export interface Habit {
  id: string;
  name: string;
  /** build: fill the quota. break: stay within it. */
  kind: "build" | "break";
  /** time is kept in minutes. */
  count: "times" | "time" | "custom";
  /** The custom unit's name ("pages"). */
  unit?: string;
  /** One of COLORS (rules.js). */
  color: string;
  created: Ymd;
  /** Oldest first; never empty. */
  quotas: Quota[];
  /** How much was done each day; days with nothing aren't listed. */
  days: Record<Ymd, number>;
  /** What a tap adds; 0 asks for an amount. Absent: 1 for times, else asks (tapAdds in rules.js). */
  tap?: number;
  /** The last amount typed in, offered the next time. */
  last?: number;
  /** When the running timer was started (ms). */
  timer?: number;
}
export interface Vacation {
  id: string;
  from: Ymd;
  to: Ymd;
  /** Ids of the habits it protects. */
  habits: string[];
}
/** A journal question. */
export interface Question {
  id: string;
  name: string;
  type: "range" | "choice" | "number" | "yesno" | "time" | "text";
  color: string;
  created: Ymd;
  /** range: whole numbers from min to max. */
  min?: number;
  max?: number;
  /** choice. gone: removed since, kept for the days it was picked. */
  options?: { id: string; name: string; gone?: boolean }[];
  /** choice: several can be picked. */
  many?: boolean;
  /** time: a start and an end, for the time between them. */
  span?: boolean;
  /** number. */
  unit?: string;
  /** Each day's answer; unanswered days aren't listed. A choice is its option's id, or a list of them (many). A time is minutes since midnight, or a Span. */
  answers: Record<Ymd, Answer>;
}
export type Answer = number | string | boolean | string[] | Span;
/** Minutes since midnight; either can be missing. An end before the start is the next day. */
export interface Span { from?: number; to?: number }
export interface Settings {
  /** The first day of the week: 0 Sunday (default), 1 Monday. */
  weekStart?: 0 | 1;
}
export interface Data {
  version: number;
  habits: Habit[];
  questions: Question[];
  vacations: Vacation[];
  settings: Settings;
}
/** How the app was opened by a widget's +: what it logged, or the habit to ask about. */
export interface Launch {
  logged?: { id: string; day: number; was: number; now: number };
  ask?: string;
}
export interface Boot {
  launch: Launch | null;
  data: Data;
  name: string;
  ver: string;
  build: string;
}

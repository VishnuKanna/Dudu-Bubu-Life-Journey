import type { Director } from './director';

/**
 * The real timeline of the story, in one place. Every in-game calendar page comes from here, so the dates agree
 * from the first week of December to the last night of the video calls. (The year is never shown.)
 */
export interface DateStamp {
  month: string;
  day: number;
}

export const TL = {
  /** Scenes 1-3: Bubu comes to the old home where Dudu has already lived for a year. */
  arrival: { month: 'DECEMBER', day: 4 },
  /** Scene 4: the weeks of house hunting run from here to the 31st. */
  houseHuntStart: { month: 'DECEMBER', day: 10 },
  /** Scene 4: the move into the 2BHK, where they stay for the rest of the story. */
  moveIn: { month: 'JANUARY', day: 5 },
  /** Mission 2, Scene 1: everyday routine in the new home (the bike is still there). */
  routine: { month: 'JANUARY', day: 12 },
  /** Mission 2, Scene 2: Dudu sells the bike. */
  bikeSold: { month: 'JANUARY', day: 20 },
  /** Mission 2, Scene 2: the black XUV 3XO arrives. */
  car: { month: 'MARCH', day: 5 },
  /** Mission 2, Scene 3: the sister's wedding and the visit to the home town. */
  wedding: { month: 'AUGUST', day: 29 },
  /** Mission 2, Scene 4: Bubu's offer from Khalifa University. */
  offer: { month: 'SEPTEMBER', day: 24 },
  /** The court marriage. */
  marriage: { month: 'OCTOBER', day: 12 },
  /** Final chapter: the visa comes through a couple of days before the flight. */
  visa: { month: 'NOVEMBER', day: 27 },
  /** Final chapter: Bubu flies to the UAE (the evening of the 29th). */
  flight: { month: 'NOVEMBER', day: 29 },
  /** Final chapter: Dudu is selected at ADCB and tells her on a call. */
  adcb: { month: 'DECEMBER', day: 2 },
  /** Final chapter: a month of video calls ends here. */
  end: { month: 'DECEMBER', day: 31 },
} as const satisfies Record<string, DateStamp>;

/** The days from `from` to `to` (inclusive) as calendar pages, crossing into the next month where needed. */
export function daysBetween(from: DateStamp, to: DateStamp): DateStamp[] {
  const names = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const len = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let m = names.indexOf(from.month);
  const endM = names.indexOf(to.month);
  if (m < 0 || endM < 0) return [];
  let day = from.day;
  const out: DateStamp[] = [];
  for (let guard = 0; guard < 400; guard++) {
    out.push({ month: names[m] ?? from.month, day });
    if (m === endM && day === to.day) break;
    day++;
    if (day > (len[m] ?? 30)) {
      day = 1;
      m = (m + 1) % 12;
    }
  }
  return out;
}

let flipCounter = 1000;

/** Puts a calendar page on screen (a fresh flip each time) with the page-turn sound. */
export function setDate(d: Pick<Director, 'hud' | 'audio'>, at: DateStamp, caption: string | null): void {
  flipCounter++;
  d.hud.set({ calendar: { month: at.month, day: at.day, flips: flipCounter, caption } });
  d.audio.pageFlip();
}

/** Shows a calendar page for `secs` seconds without holding the scene up (it only clears the page it put up itself). */
export function flashDate(d: Pick<Director, 'hud' | 'audio' | 'wait'> & { isAlive?: () => boolean }, at: DateStamp, caption: string | null, secs = 3.2): void {
  setDate(d, at, caption);
  const mine = flipCounter;
  void (async () => {
    await d.wait(secs);
    if ((d.isAlive?.() ?? true) && flipCounter === mine) d.hud.set({ calendar: null });
  })();
}

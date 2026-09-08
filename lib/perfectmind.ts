const BASE_URL = "https://ubc.perfectmind.com";
const ORGANIZATION_ID = "24063";
const CALENDAR_ID = "e65c1527-c4f8-4316-b6d6-3b174041f00e";
const WIDGET_ID = "c7c36ee3-2494-4de2-b2cb-d50a86487656";
const TIME_ZONE = "America/Vancouver";

export const SOURCE_URL =
  `${BASE_URL}/${ORGANIZATION_ID}/Clients/BookMe4FacilityList/List?calendarId=${CALENDAR_ID}&widgetId=${WIDGET_ID}&embed=False&singleCalendarWidget=true`;

export const COURTS = [
  { id: "c0668c1c-1fd6-4432-a20e-4c50aaad5baa", name: "Court 01", outdoor: false },
  { id: "e2d99dda-cdc4-4af4-8df6-6c8061ffd56f", name: "Court 02", outdoor: false },
  { id: "c117a102-0ba0-4aa8-b8cf-eb8a1480be55", name: "Court 03", outdoor: false },
  { id: "47f78e62-2ac0-4d39-8ffa-5d331f60e14e", name: "Court 04", outdoor: false },
  { id: "e5432c07-c2a6-46d1-a5d7-25c58567046c", name: "Court 05", outdoor: false },
  { id: "f7000b6c-0d93-472b-97af-e0f22915439f", name: "Court 06", outdoor: false },
  { id: "5dac0879-1fbb-4dfe-ac67-5dcaa925d2f5", name: "Court 07", outdoor: false },
  { id: "ccbf3aa0-f263-44eb-b394-a603115f587a", name: "Court 08", outdoor: false },
  { id: "9f475d76-dbc1-463e-9097-210f31681e2f", name: "Court 09 (Outdoor)", outdoor: true },
  { id: "d5894b7a-2b61-4345-a1a8-ea8a50c921ae", name: "Court 10", outdoor: false },
  { id: "d3a55644-6681-42a7-b8f5-09d796d35c07", name: "Court 11", outdoor: false },
  { id: "00dc0e70-6536-4a5a-b60b-9f6b0d0ba050", name: "Court 12", outdoor: false },
  { id: "308fd9d5-0de2-442e-8bd7-3fa6b607d170", name: "Court 13", outdoor: false },
] as const;

type Service = {
  ID: string;
  Durations: Array<{ Duration: number; FeeType: number; DurationIDs: string[] }>;
};

type PerfectMindSpot = {
  Time: { Hours: number; Minutes: number };
  Duration: { TotalMinutes: number };
  IsDisabled: boolean;
  Title: string;
};

type PerfectMindDay = {
  Date: string;
  BookingGroups: Array<{ AvailableSpots: PerfectMindSpot[] }>;
};

type PerfectMindResponse = { availabilities: PerfectMindDay[] };

export type AvailabilitySlot = {
  minutes: number;
  time: string;
  durationMinutes: number;
  courts: string[];
};

export type AvailabilityDay = {
  date: string;
  slots: AvailabilitySlot[];
  advanceSlotCount: number;
};

export type AvailabilityPayload = {
  generatedAt: string;
  sourceUrl: string;
  dates: string[];
  days: AvailabilityDay[];
  courts: Array<{ id: string; name: string; outdoor: boolean }>;
  failedCourts: string[];
};

function getVancouverNow() {
  const values: Record<string, string> = {};
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(new Date())
    .forEach((part) => {
      if (part.type !== "literal") values[part.type] = part.value;
    });

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}:${values.second}`,
  };
}

function createDateWindow(start: string, count = 8) {
  const [year, month, day] = start.split("-").map(Number);
  return Array.from({ length: count }, (_, index) => {
    const value = new Date(Date.UTC(year, month - 1, day + index));
    return value.toISOString().slice(0, 10);
  });
}

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function parseConfiguration(html: string) {
  const tokenMatches = [...html.matchAll(/name="__RequestVerificationToken"[^>]*value="([^"]+)"/g)];
  const token = tokenMatches.map((match) => match[1]).find(Boolean);
  const servicesJson = html.match(/services:\s*(\[.*?\]),\s*availabilityUrl:/s)?.[1];

  if (!token || !servicesJson) {
    throw new Error("PerfectMind page configuration could not be read.");
  }

  const services = JSON.parse(servicesJson) as Service[];
  const service = services[0];
  const duration = service?.Durations?.[0];

  if (!service || !duration) {
    throw new Error("PerfectMind service configuration is missing.");
  }

  return { token: decodeHtml(token), service, duration };
}

function getCookieHeader(headers: Headers) {
  const extendedHeaders = headers as Headers & { getSetCookie?: () => string[] };
  const setCookies =
    extendedHeaders.getSetCookie?.() ??
    (headers.get("set-cookie") ? [headers.get("set-cookie") as string] : []);

  return setCookies
    .flatMap((header) => header.split(/,(?=\s*[^;,=\s]+=[^;,]+)/))
    .map((cookie) => cookie.trim().split(";")[0])
    .filter(Boolean)
    .join("; ");
}

function requestDate(date: string, isToday: boolean, currentTime: string) {
  return `${date}T${isToday ? currentTime : "00:00:00"}.000Z`;
}

async function fetchCourt(court: (typeof COURTS)[number], startDate: string, currentTime: string) {
  const arrivalDate = requestDate(startDate, true, currentTime);
  const facilityUrl = new URL(`/${ORGANIZATION_ID}/Clients/BookMe4LandingPages/Facility`, BASE_URL);
  facilityUrl.searchParams.set("facilityId", court.id);
  facilityUrl.searchParams.set("widgetId", WIDGET_ID);
  facilityUrl.searchParams.set("calendarId", CALENDAR_ID);
  facilityUrl.searchParams.set("arrivalDate", arrivalDate);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  try {
    const pageResponse = await fetch(facilityUrl, {
      headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0 Court Availability Viewer" },
      cache: "no-store",
      signal: controller.signal,
    });

    if (!pageResponse.ok) throw new Error(`Facility page returned ${pageResponse.status}.`);

    const html = await pageResponse.text();
    const cookie = getCookieHeader(pageResponse.headers);
    const { token, service, duration } = parseConfiguration(html);
    const body = new URLSearchParams({
      facilityId: court.id,
      date: arrivalDate,
      daysCount: "8",
      duration: String(duration.Duration),
      serviceId: service.ID,
      calendarId: CALENDAR_ID,
      feeType: String(duration.FeeType),
      __RequestVerificationToken: token,
    });
    duration.DurationIDs.forEach((id) => body.append("durationIds[]", id));

    const response = await fetch(
      `${BASE_URL}/${ORGANIZATION_ID}/Clients/BookMe4LandingPages/FacilityAvailability`,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          Cookie: cookie,
          Referer: facilityUrl.toString(),
          "X-Requested-With": "XMLHttpRequest",
        },
        body,
        cache: "no-store",
        signal: controller.signal,
      },
    );

    if (!response.ok) throw new Error(`Availability returned ${response.status}.`);
    return (await response.json()) as PerfectMindResponse;
  } finally {
    clearTimeout(timeout);
  }
}

function dateFromPerfectMind(value: string) {
  const milliseconds = Number(value.match(/Date\((\d+)/)?.[1]);
  if (!Number.isFinite(milliseconds)) return null;
  return new Date(milliseconds).toISOString().slice(0, 10);
}

function formatTime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const suffix = hours >= 12 ? "PM" : "AM";
  const displayHour = hours % 12 || 12;
  return `${displayHour}:${String(minute).padStart(2, "0")} ${suffix}`;
}

let cached: { expiresAt: number; value: AvailabilityPayload } | undefined;

export async function getAvailability(force = false): Promise<AvailabilityPayload> {
  if (!force && cached && cached.expiresAt > Date.now()) return cached.value;

  const now = getVancouverNow();
  const dates = createDateWindow(now.date);
  const results = await Promise.allSettled(
    COURTS.map((court) => fetchCourt(court, now.date, now.time)),
  );
  const byDate = new Map(
    dates.map((date) => [date, { slots: new Map<number, { duration: number; courts: Set<string> }>(), locked: 0 }]),
  );
  const failedCourts: string[] = [];

  results.forEach((result, courtIndex) => {
    const court = COURTS[courtIndex];
    if (result.status === "rejected") {
      failedCourts.push(court.name);
      return;
    }

    result.value.availabilities.forEach((day) => {
      const date = dateFromPerfectMind(day.Date);
      const aggregate = date ? byDate.get(date) : undefined;
      if (!aggregate) return;

      day.BookingGroups.flatMap((group) => group.AvailableSpots).forEach((spot) => {
        const minutes = spot.Time.Hours * 60 + spot.Time.Minutes;
        const isAdvanceAvailability =
          spot.IsDisabled && /24hrs|24 hours|24 hrs/i.test(spot.Title);
        if (spot.IsDisabled && !isAdvanceAvailability) return;
        if (isAdvanceAvailability) aggregate.locked += 1;

        const slot = aggregate.slots.get(minutes) ?? {
          duration: spot.Duration.TotalMinutes,
          courts: new Set<string>(),
        };
        slot.courts.add(court.name);
        aggregate.slots.set(minutes, slot);
      });
    });
  });

  const value: AvailabilityPayload = {
    generatedAt: new Date().toISOString(),
    sourceUrl: SOURCE_URL,
    dates,
    days: dates.map((date) => {
      const aggregate = byDate.get(date)!;
      return {
        date,
        advanceSlotCount: aggregate.locked,
        slots: [...aggregate.slots.entries()]
          .sort(([left], [right]) => left - right)
          .map(([minutes, slot]) => ({
            minutes,
            time: formatTime(minutes),
            durationMinutes: slot.duration,
            courts: [...slot.courts],
          })),
      };
    }),
    courts: COURTS.map((court) => ({ ...court })),
    failedCourts,
  };

  if (failedCourts.length < COURTS.length) cached = { expiresAt: Date.now() + 60_000, value };
  return value;
}

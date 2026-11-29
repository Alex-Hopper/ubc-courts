"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import type { AvailabilityPayload } from "@/lib/perfectmind";
import { cn } from "@/lib/utils";

const SOURCE_URL =
  "https://ubc.perfectmind.com/24063/Clients/BookMe4FacilityList/List?calendarId=e65c1527-c4f8-4316-b6d6-3b174041f00e&widgetId=c7c36ee3-2494-4de2-b2cb-d50a86487656&embed=False&singleCalendarWidget=true";

function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-CA", {
    ...options,
    timeZone: "America/Vancouver",
  }).format(new Date(`${date}T12:00:00Z`));
}

function formatTime(minutes: number) {
  const hour = Math.floor(minutes / 60);
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:00 ${suffix}`;
}

function courtNumber(name: string) {
  return name.match(/\d+/)?.[0] ?? name;
}

function dayHours(date: string) {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const closingHour = weekday === 1 ? 20 : 23;
  return Array.from({ length: closingHour - 8 }, (_, index) => (index + 8) * 60);
}

type BookingTier = "public" | "pass" | "not-yet";

const tierStyles: Record<BookingTier, { cell: string; marker: string; label: string }> = {
  public: { cell: "bg-[#e5f5e9]", marker: "bg-[#28764c] text-white", label: "Anyone can book" },
  pass: { cell: "bg-[#e7f0fb]", marker: "bg-[#3973ad] text-white", label: "Paid pass required" },
  "not-yet": { cell: "bg-[#f0ebf6]", marker: "bg-[#786493] text-white", label: "Not bookable yet" },
};

function timeZoneOffsetAt(timestamp: number) {
  const values: Record<string, number> = {};
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Vancouver",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(new Date(timestamp))
    .forEach((part) => {
      if (part.type !== "literal") values[part.type] = Number(part.value);
    });

  return Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    values.hour,
    values.minute,
    values.second,
  ) - timestamp;
}

function bookingTier(date: string, minutes: number, generatedAt: string): BookingTier {
  const [year, month, day] = date.split("-").map(Number);
  const wallClock = Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60);
  const slotTimestamp = wallClock - timeZoneOffsetAt(wallClock);
  const hoursUntil = (slotTimestamp - new Date(generatedAt).getTime()) / 3_600_000;

  if (hoursUntil <= 24) return "public";
  if (hoursUntil <= 72) return "pass";
  return "not-yet";
}

function LoadingGrid() {
  return (
    <Card className="overflow-hidden" aria-label="Loading availability">
      <div className="overflow-hidden p-4">
        <Skeleton className="mb-3 h-12 w-full" />
        <div className="space-y-2">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      </div>
    </Card>
  );
}

export function CourtAvailability() {
  const [data, setData] = useState<AvailabilityPayload | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [pairsOnly, setPairsOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (force = false) => {
    force ? setRefreshing(true) : setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/availability${force ? `?refresh=${Date.now()}` : ""}`, {
        cache: "no-store",
      });
      const payload = (await response.json()) as AvailabilityPayload & { error?: string };
      if (!response.ok) throw new Error(payload.error || "Availability could not be loaded.");
      setData(payload);
      setSelectedDate((current) => current || payload.dates[0]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Availability could not be loaded.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const day = data?.days.find((item) => item.date === selectedDate);
  const slotsByTime = useMemo(
    () => new Map((day?.slots ?? []).map((slot) => [slot.minutes, slot])),
    [day],
  );
  const rows = useMemo(() => {
    if (!selectedDate) return [];
    return dayHours(selectedDate).filter((minutes) => {
      const availableCount = slotsByTime.get(minutes)?.courts.length ?? 0;
      return !pairsOnly || availableCount >= 2;
    });
  }, [pairsOnly, selectedDate, slotsByTime]);
  const openingCount = day?.slots.reduce((sum, slot) => sum + slot.courts.length, 0) ?? 0;
  const selectedIndex = data?.dates.indexOf(selectedDate) ?? 0;

  return (
    <main className="min-h-screen bg-[#f4f7f2] text-[#18231d]">
      <header className="border-b border-[#dce4db] bg-white/90 px-5 py-5 backdrop-blur md:px-10">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#1d5e43] text-lg font-bold text-white">U</span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#5f7468]">UBC Tennis Centre</p>
              <h1 className="text-xl font-semibold tracking-tight">Court availability</h1>
            </div>
          </div>
          <div className="hidden items-center gap-2 text-sm text-[#5f7468] sm:flex">
            <span className={cn("size-2 rounded-full", error ? "bg-amber-500" : "bg-[#36a568]")} />
            {error ? "Schedule unavailable" : "Live schedule"}
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6 md:px-10 md:py-10">
        <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-medium text-[#52705f]">
              <span aria-hidden="true">●</span> Vancouver time
            </p>
            <h2 className="max-w-2xl text-3xl font-semibold tracking-[-0.035em] md:text-4xl">
              Every court. Every hour. One glance.
            </h2>
          </div>
          <Button variant="outline" onClick={() => void load(true)} disabled={refreshing}>
            <span aria-hidden="true" className={cn("text-base leading-none", refreshing && "animate-spin")}>↻</span>
            {refreshing ? "Refreshing…" : "Refresh availability"}
          </Button>
        </div>

        {data && (
          <div className="mb-7 grid grid-cols-4 gap-2 rounded-2xl border border-[#dce4db] bg-white p-2 shadow-[0_8px_30px_rgba(25,53,36,0.06)] md:grid-cols-8">
            {data.dates.map((date, index) => {
              const active = date === selectedDate;
              return (
                <button
                  key={date}
                  onClick={() => setSelectedDate(date)}
                  aria-pressed={active}
                  aria-label={formatDate(date, { weekday: "long", month: "long", day: "numeric" })}
                  className={cn(
                    "rounded-xl px-2 py-3 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d5e43]",
                    active ? "bg-[#1d5e43] text-white shadow-sm" : "hover:bg-[#f2f6f1]",
                  )}
                >
                  <span className={cn("block text-[10px] font-bold uppercase tracking-[0.12em]", active ? "text-[#c7e5d3]" : "text-[#718178]")}>
                    {index === 0 ? "Today" : formatDate(date, { weekday: "short" })}
                  </span>
                  <span className="mt-1 block text-sm font-semibold">
                    {formatDate(date, { month: "short", day: "numeric" })}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mb-4 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div>
            <h3 className="text-lg font-semibold">
              {selectedDate
                ? `${selectedIndex === 0 ? "Today" : formatDate(selectedDate, { weekday: "long" })}, ${formatDate(selectedDate, { month: "long", day: "numeric" })}`
                : "Court schedule"}
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#607368]">
              <span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-[#28764c]" /> Anyone · within 24h</span>
              <span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-[#3973ad]" /> Paid pass · within 72h</span>
              <span className="flex items-center gap-2"><span className="size-3 rounded-sm bg-[#786493]" /> Not bookable yet</span>
              <span className="flex items-center gap-2"><span className="size-3 rounded-sm border border-[#d9e1da] bg-[#f4f6f4]" /> Unavailable</span>
              <span>09 is outdoor</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#40584b]">
              <Switch checked={pairsOnly} onCheckedChange={setPairsOnly} aria-label="Only show times with two or more courts" />
              2+ courts only
            </label>
            {data && <Badge>{openingCount} {openingCount === 1 ? "opening" : "openings"}</Badge>}
          </div>
        </div>

        {error && (
          <Card className="mb-4 border-amber-200 bg-amber-50">
            <CardContent className="flex items-start gap-3">
              <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full bg-amber-700 text-xs font-bold text-white">!</span>
              <div>
                <p className="font-semibold text-amber-950">The schedule did not load</p>
                <p className="mt-1 text-sm text-amber-800">{error}</p>
                <Button className="mt-4" size="sm" onClick={() => void load(true)}>Try again</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {loading ? (
          <LoadingGrid />
        ) : rows.length > 0 && data ? (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto" role="region" aria-label="Court availability grid" tabIndex={0}>
              <table className="w-full min-w-[940px] border-separate border-spacing-0 text-center">
                <caption className="sr-only">Hourly availability for all thirteen UBC tennis courts</caption>
                <thead>
                  <tr>
                    <th className="sticky left-0 z-30 w-[112px] border-b border-r border-[#dce4dd] bg-[#f8faf8] px-4 py-4 text-left text-xs font-semibold uppercase tracking-[0.08em] text-[#64776c]">
                      Time
                    </th>
                    {data.courts.map((court) => (
                      <th key={court.id} scope="col" className="min-w-[62px] border-b border-r border-[#e3e9e4] bg-[#f8faf8] px-2 py-3 last:border-r-0">
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#718178]">Court</span>
                        <span className="mt-0.5 block font-mono text-base font-bold tabular-nums text-[#263c30]">{courtNumber(court.name)}</span>
                        {court.outdoor && <span className="mt-0.5 block text-[9px] font-semibold uppercase text-[#7b6b43]">Out</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((minutes) => {
                    const available = new Set(slotsByTime.get(minutes)?.courts ?? []);
                    return (
                      <tr key={minutes}>
                        <th scope="row" className="sticky left-0 z-20 border-b border-r border-[#dce4dd] bg-white px-4 py-3 text-left font-mono text-sm font-semibold tabular-nums text-[#344a3e]">
                          {formatTime(minutes)}
                        </th>
                        {data.courts.map((court) => {
                          const isAvailable = available.has(court.name);
                          const tier = isAvailable ? bookingTier(selectedDate, minutes, data.generatedAt) : null;
                          const tierStyle = tier ? tierStyles[tier] : null;
                          const status = tierStyle?.label ?? "Unavailable";
                          return (
                            <td
                              key={court.id}
                              aria-label={`${court.name} at ${formatTime(minutes)}: ${isAvailable ? `available, ${status}` : status}`}
                              className={cn(
                                "h-12 border-b border-r border-[#e3e9e4] p-1.5 last:border-r-0",
                                tierStyle?.cell ?? "bg-white",
                              )}
                            >
                              <span
                                className={cn(
                                  "mx-auto grid size-8 place-items-center rounded-lg text-sm font-bold",
                                  tierStyle ? `${tierStyle.marker} shadow-sm` : "bg-[#f3f5f3] text-[#b2bcb5]",
                                )}
                                title={`${court.name} · ${formatTime(minutes)} · ${status}`}
                              >
                                {isAvailable ? "✓" : "—"}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="border-t border-[#e1e8e2] bg-[#fafcf9] px-4 py-3 text-xs leading-5 text-[#687a70]">
              All published openings stay visible. Cell color shows who can book at that time.
            </div>
          </Card>
        ) : !error && (
          <Card>
            <CardContent className="py-12 text-center">
              <div className="mx-auto mb-4 grid size-12 place-items-center rounded-2xl bg-[#e7f1e9] text-xl text-[#2d6847]">✦</div>
              <h4 className="text-lg font-semibold">No times have two courts open together</h4>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6b7e73]">
                Turn off the 2+ courts filter to see the complete hourly calendar.
              </p>
            </CardContent>
          </Card>
        )}

        {data && (
          <footer className="mt-8 flex flex-col gap-2 border-t border-[#dce4db] pt-5 text-xs text-[#6b7e73] sm:flex-row sm:items-center sm:justify-between">
            <p>
              Updated {new Intl.DateTimeFormat("en-CA", { timeZone: "America/Vancouver", hour: "numeric", minute: "2-digit" }).format(new Date(data.generatedAt))}
              {data.failedCourts.length > 0 && ` · ${data.failedCourts.length} court${data.failedCourts.length === 1 ? "" : "s"} could not be checked`}
            </p>
            <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="font-semibold text-[#315f48] underline decoration-[#9fbaa9] underline-offset-4">
              View UBC’s original schedule
            </a>
          </footer>
        )}
      </section>
    </main>
  );
}

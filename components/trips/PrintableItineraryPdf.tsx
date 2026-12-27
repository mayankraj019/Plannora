"use client";

import { formatInr } from "@/components/ui/CurrencyConverter";

interface PrintableItineraryPdfProps {
  itinerary: any;
  currCode: string;
  currSymbol: string;
  perDayMin?: number;
  perDayMax?: number;
  liveInrRate: number | null;
}

function formatActivityCost(estimatedCost: any): string {
  if (!estimatedCost) return "Free";
  if (typeof estimatedCost === "object") {
    if (estimatedCost.note) return String(estimatedCost.note);
    if (estimatedCost.amount === 0) return "Free";
    return `${estimatedCost.currency || ""} ${estimatedCost.amount ?? ""}`.trim();
  }
  return String(estimatedCost);
}

export default function PrintableItineraryPdf({
  itinerary,
  currCode,
  currSymbol,
  perDayMin,
  perDayMax,
  liveInrRate,
}: PrintableItineraryPdfProps) {
  if (!itinerary) return null;

  const cost = itinerary.estimatedTotalCost;
  const days = Array.isArray(itinerary.days) ? itinerary.days : [];
  const restaurants = Array.isArray(itinerary.recommendedRestaurants)
    ? itinerary.recommendedRestaurants
    : [];
  const highlights = Array.isArray(itinerary.highlights) ? itinerary.highlights : [];
  const packing = Array.isArray(itinerary.packingEssentials) ? itinerary.packingEssentials : [];
  const budgetTips = Array.isArray(cost?.budgetTips) ? cost.budgetTips : [];
  const culturalTips = Array.isArray(itinerary.culturalTips) ? itinerary.culturalTips : [];

  const generatedDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <article
      className="plannora-pdf-sheet hidden print:block text-[#18181b] bg-white font-body"
      aria-label="Printable Plannora Travel Itinerary"
    >
      {/* Single crisp diagonal Plannora watermark across every printed PDF page */}
      <div
        className="plannora-pdf-watermark hidden print:flex print:fixed print:inset-0 print:items-center print:justify-center print:pointer-events-none print:z-0"
        aria-hidden="true"
      >
        <svg viewBox="0 0 800 1120" className="w-full h-full">
          <text
            x="400"
            y="560"
            textAnchor="middle"
            dominantBaseline="middle"
            transform="rotate(-32 400 560)"
            fill="#18181b"
            fillOpacity="0.065"
            fontFamily="Montserrat, system-ui, sans-serif"
            fontSize="84"
            fontWeight="700"
            letterSpacing="26"
          >
            PLANNORA
          </text>
        </svg>
      </div>

      <div className="relative z-10 space-y-6">
        {/* 1. Fixed Plannora Branded Header */}
        <header className="flex items-center justify-between border-b-2 border-[#FF8C42] pb-4">
          <div className="flex items-center gap-3">
            <img
              src="/plannora-app-icon-v2.png"
              alt="Plannora"
              className="w-10 h-10 rounded-lg object-contain border border-[#e5dfd7]"
            />
            <div>
              <p className="font-display font-bold tracking-[0.26em] text-lg text-[#18181b] leading-none">
                PLANNORA
              </p>
              <p className="text-[11px] font-mono uppercase tracking-widest text-[#FF8C42] mt-1 font-semibold">
                Structured Travel Itinerary
              </p>
            </div>
          </div>
          <div className="text-right text-[11px] text-[#52525b] leading-relaxed">
            <p className="font-semibold text-[#18181b]">plannora.co.in</p>
            <p>Generated on {generatedDate}</p>
            <p>{days.length} Day Plan</p>
          </div>
        </header>

        {/* 2. Fixed Trip Overview Summary Card */}
        <section className="plannora-pdf-block rounded-xl border border-[#e5dfd7] bg-[#faf7f3] p-5">
          <h1 className="text-2xl font-display font-bold text-[#18181b] leading-tight">
            {itinerary.tripTitle || itinerary.user_destination}
          </h1>
          {itinerary.user_tripTypes?.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {itinerary.user_tripTypes.map((theme: string) => (
                <span
                  key={theme}
                  className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-0.5 rounded-full border border-[#FF8C42]/50 bg-[#FF8C42]/12 text-[#b45309] font-semibold"
                >
                  {theme}
                </span>
              ))}
            </div>
          )}

          <div className="grid grid-cols-4 gap-3 mt-4 pt-4 border-t border-[#e5dfd7] text-xs">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#71717a]">
                Destination
              </p>
              <p className="font-semibold text-[#18181b] mt-0.5">{itinerary.user_destination}</p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#71717a]">Dates</p>
              <p className="font-semibold text-[#18181b] mt-0.5">{itinerary.user_dates}</p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#71717a]">
                Travelers
              </p>
              <p className="font-semibold text-[#18181b] mt-0.5 capitalize">
                {itinerary.user_companions}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-[#71717a]">
                Budget Tier
              </p>
              <p className="font-semibold text-[#18181b] mt-0.5 capitalize">
                {itinerary.user_budget}
              </p>
            </div>
          </div>

          {itinerary.summary && (
            <p className="mt-3 pt-3 border-t border-[#e5dfd7] text-xs text-[#27272a] leading-relaxed">
              {itinerary.summary}
            </p>
          )}
        </section>

        {/* 3. Fixed Estimated Budget & INR Breakdown */}
        {cost && (
          <section className="plannora-pdf-block rounded-xl border border-[#e5dfd7] p-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#e5dfd7] pb-3 mb-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest text-[#FF8C42] font-bold">
                  Estimated Budget
                </p>
                <p className="text-xl font-bold text-[#18181b] mt-0.5">
                  {currSymbol}
                  {cost.min?.toLocaleString()} – {currSymbol}
                  {cost.max?.toLocaleString()}{" "}
                  <span className="text-xs font-normal text-[#52525b]">{currCode}</span>
                </p>
                {typeof perDayMin === "number" && typeof perDayMax === "number" && (
                  <p className="text-[11px] text-[#52525b]">
                    ~{currSymbol}
                    {perDayMin.toLocaleString()}–{currSymbol}
                    {perDayMax.toLocaleString()} per day
                  </p>
                )}
              </div>
              {currCode !== "INR" && liveInrRate !== null && (
                <div className="text-right">
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#71717a]">
                    Live INR Estimate (1 {currCode} = ₹{liveInrRate.toFixed(2)})
                  </p>
                  <p className="text-base font-bold text-[#0f766e] mt-0.5">
                    {formatInr(cost.min * liveInrRate)} – {formatInr(cost.max * liveInrRate)} INR
                  </p>
                </div>
              )}
            </div>

            {cost.breakdown && (
              <div className="grid grid-cols-4 gap-3 text-xs">
                {Object.entries(cost.breakdown).map(([cat, val]: [string, any]) => (
                  <div key={cat} className="rounded-lg bg-[#faf7f3] border border-[#e5dfd7] p-2.5">
                    <p className="capitalize text-[10px] font-mono text-[#71717a]">{cat}</p>
                    <p className="font-bold text-[#18181b] mt-0.5">
                      {currSymbol}
                      {typeof val === "number" ? val.toLocaleString() : val}
                    </p>
                    {currCode !== "INR" && liveInrRate !== null && typeof val === "number" && (
                      <p className="text-[10px] text-[#0f766e]">{formatInr(val * liveInrRate)}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 4. Structured Day-by-Day Itinerary */}
        <section className="space-y-5">
          {days.map((day: any) => (
            <div key={day.dayNumber} className="rounded-xl border border-[#e5dfd7] overflow-hidden">
              <div className="plannora-pdf-day-header bg-[#18181b] text-white px-4 py-3 flex items-center justify-between gap-4 border-l-4 border-[#FF8C42]">
                <div>
                  <h2 className="text-sm font-bold">
                    Day {day.dayNumber} — {day.theme}
                  </h2>
                  {day.weatherNote && (
                    <p className="text-[11px] text-[#e4e4e7] mt-0.5">{day.weatherNote}</p>
                  )}
                </div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#FF8C42] shrink-0">
                  {Array.isArray(day.activities) ? day.activities.length : 0} Stops
                </span>
              </div>

              {day.meals && (
                <div className="plannora-pdf-block grid grid-cols-3 gap-2.5 bg-[#faf7f3] px-4 py-2.5 border-b border-[#e5dfd7] text-[11px]">
                  {[
                    { label: "Breakfast", data: day.meals.breakfast },
                    { label: "Lunch", data: day.meals.lunch },
                    { label: "Dinner", data: day.meals.dinner },
                  ].map((meal) => (
                    <div key={meal.label}>
                      <span className="font-semibold text-[#b45309]">{meal.label}: </span>
                      <span className="text-[#27272a]">{meal.data?.suggestion || "—"}</span>
                      {meal.data?.estimatedCost && (
                        <span className="text-[#71717a]"> ({meal.data.estimatedCost})</span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="divide-y divide-[#ece6de]">
                {(day.activities || []).map((act: any, idx: number) => (
                  <div
                    key={act.id || idx}
                    className="plannora-pdf-block px-4 py-3 grid grid-cols-[74px_1fr_92px] gap-3 items-start text-xs"
                  >
                    <div className="font-mono font-bold text-[#c2410c] text-[11px] pt-0.5">
                      {act.time || `Stop ${idx + 1}`}
                    </div>
                    <div>
                      <p className="font-bold text-[#18181b] text-[13px]">{act.name}</p>
                      <p className="text-[11px] text-[#52525b] mt-0.5">
                        {act.location}
                        {act.duration ? ` · ${act.duration}` : ""}
                        {act.category ? ` · ${String(act.category).toUpperCase()}` : ""}
                      </p>
                      {act.description && (
                        <p className="text-[11px] text-[#27272a] mt-1 leading-relaxed">
                          {act.description}
                        </p>
                      )}
                      {act.tips && (
                        <p className="text-[10px] text-[#92400e] mt-1">
                          <strong>Tip:</strong> {act.tips}
                        </p>
                      )}
                    </div>
                    <div className="text-right font-semibold text-[#0f766e] text-[11px]">
                      {formatActivityCost(act.estimatedCost)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        {/* 5. Highlights, Packing, Budget Tips, Cultural & Dining */}
        {(highlights.length > 0 ||
          packing.length > 0 ||
          budgetTips.length > 0 ||
          culturalTips.length > 0 ||
          restaurants.length > 0) && (
          <section className="plannora-pdf-block grid grid-cols-2 gap-4 pt-2">
            {highlights.length > 0 && (
              <div className="rounded-xl border border-[#e5dfd7] p-4">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#c2410c] mb-2">
                  Trip Highlights
                </h3>
                <ul className="list-disc list-inside text-[11px] text-[#27272a] space-y-1">
                  {highlights.map((item: string, idx: number) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {packing.length > 0 && (
              <div className="rounded-xl border border-[#e5dfd7] p-4">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#c2410c] mb-2">
                  Packing Essentials
                </h3>
                <ul className="list-disc list-inside text-[11px] text-[#27272a] space-y-1">
                  {packing.map((item: string, idx: number) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {(budgetTips.length > 0 || culturalTips.length > 0) && (
              <div className="rounded-xl border border-[#e5dfd7] p-4">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#c2410c] mb-2">
                  Local & Money-Saving Tips
                </h3>
                <ul className="list-disc list-inside text-[11px] text-[#27272a] space-y-1">
                  {[...budgetTips, ...culturalTips].map((tip: string, idx: number) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            {restaurants.length > 0 && (
              <div className="rounded-xl border border-[#e5dfd7] p-4">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#c2410c] mb-2">
                  Recommended Dining
                </h3>
                <ul className="space-y-1.5 text-[11px] text-[#27272a]">
                  {restaurants.map((r: any, idx: number) => (
                    <li key={idx}>
                      <span className="font-semibold text-[#18181b]">{r.name}</span>
                      {r.cuisine ? ` · ${r.cuisine}` : ""}
                      {r.priceRange ? ` (${r.priceRange})` : ""}
                      {r.location ? ` — ${r.location}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* 6. Branded Plannora Document Footer */}
        <footer className="border-t border-[#e5dfd7] pt-3 flex items-center justify-between text-[10px] text-[#71717a]">
          <span>
            <strong className="tracking-widest text-[#18181b]">PLANNORA</strong> · Planned with AI
          </span>
          <span>plannora.co.in</span>
        </footer>
      </div>
    </article>
  );
}

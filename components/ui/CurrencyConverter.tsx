"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRightLeft, RefreshCw } from "lucide-react";

const COMMON_CURRENCIES: ReadonlyArray<{ code: string; label: string }> = [
  { code: "GBP", label: "GBP — British Pound" },
  { code: "USD", label: "USD — US Dollar" },
  { code: "EUR", label: "EUR — Euro" },
  { code: "JPY", label: "JPY — Japanese Yen" },
  { code: "AED", label: "AED — UAE Dirham" },
  { code: "SGD", label: "SGD — Singapore Dollar" },
  { code: "THB", label: "THB — Thai Baht" },
  { code: "IDR", label: "IDR — Indonesian Rupiah" },
  { code: "AUD", label: "AUD — Australian Dollar" },
  { code: "CAD", label: "CAD — Canadian Dollar" },
  { code: "CHF", label: "CHF — Swiss Franc" },
  { code: "MYR", label: "MYR — Malaysian Ringgit" },
  { code: "VND", label: "VND — Vietnamese Dong" },
  { code: "KRW", label: "KRW — South Korean Won" },
  { code: "TRY", label: "TRY — Turkish Lira" },
  { code: "LKR", label: "LKR — Sri Lankan Rupee" },
  { code: "NPR", label: "NPR — Nepalese Rupee" },
  { code: "ZAR", label: "ZAR — South African Rand" },
  { code: "NZD", label: "NZD — New Zealand Dollar" },
  { code: "HKD", label: "HKD — Hong Kong Dollar" },
];

export interface LiveInrRateState {
  rate: number | null;
  loading: boolean;
  error: string | null;
  updatedAt: string | null;
  refresh: () => void;
}

/** Fetches the real-time exchange rate from a given currency code to INR. */
export function useLiveInrRate(baseCurrency: string): LiveInrRateState {
  const normalizedBase = useMemo(() => {
    const clean = (baseCurrency || "USD").trim().toUpperCase();
    return /^[A-Z]{3}$/.test(clean) ? clean : "USD";
  }, [baseCurrency]);

  const [rate, setRate] = useState<number | null>(normalizedBase === "INR" ? 1 : null);
  const [loading, setLoading] = useState<boolean>(normalizedBase !== "INR");
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  const loadRate = useCallback(
    async (forceRefresh = false) => {
      if (normalizedBase === "INR") {
        setRate(1);
        setLoading(false);
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/currency?base=${encodeURIComponent(normalizedBase)}${forceRefresh ? "&refresh=1" : ""}`
        );
        const data = await res.json();
        if (!res.ok || !data?.success || typeof data.rate !== "number") {
          throw new Error(data?.error || "Unable to fetch live rate");
        }
        setRate(data.rate);
        setUpdatedAt(data.updatedAt || null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Live rate unavailable");
      } finally {
        setLoading(false);
      }
    },
    [normalizedBase]
  );

  useEffect(() => {
    loadRate(false);
  }, [loadRate]);

  return {
    rate,
    loading,
    error,
    updatedAt,
    refresh: () => {
      void loadRate(true);
    },
  };
}

export function formatInr(amount: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits,
  }).format(amount);
}

interface CurrencyConverterProps {
  defaultCurrency: string;
  initialAmount?: number;
}

export function CurrencyConverter({
  defaultCurrency,
  initialAmount = 100,
}: CurrencyConverterProps) {
  const safeDefault = useMemo(() => {
    const clean = (defaultCurrency || "USD").trim().toUpperCase();
    if (clean === "INR") return "USD";
    return /^[A-Z]{3}$/.test(clean) ? clean : "USD";
  }, [defaultCurrency]);

  const [currency, setCurrency] = useState<string>(safeDefault);
  const [amountText, setAmountText] = useState<string>(() =>
    String(Math.max(1, Math.round(initialAmount)))
  );

  useEffect(() => {
    setCurrency(safeDefault);
  }, [safeDefault]);

  useEffect(() => {
    if (typeof initialAmount === "number" && initialAmount > 0) {
      setAmountText(String(Math.round(initialAmount)));
    }
  }, [initialAmount]);

  const { rate, loading, error, refresh } = useLiveInrRate(currency);

  const options = useMemo(() => {
    if (COMMON_CURRENCIES.some((c) => c.code === currency)) {
      return COMMON_CURRENCIES;
    }
    return [{ code: currency, label: `${currency} — Local Currency` }, ...COMMON_CURRENCIES];
  }, [currency]);

  const parsedAmount = Number.parseFloat(amountText);
  const validAmount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0;
  const convertedInr = rate !== null ? validAmount * rate : null;

  return (
    <div className="mt-4 pt-4 border-t border-white/10">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF8C42]">
          <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
          Currency Converter (to INR)
        </span>
        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          aria-label="Refresh live exchange rate"
          className="inline-flex items-center gap-1 text-[11px] text-[#ebe1d7]/60 hover:text-[#FF8C42] transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>Live</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="conv-amount" className="sr-only">
            Amount in {currency}
          </label>
          <input
            id="conv-amount"
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            placeholder="Amount"
            className="w-full h-9 px-2.5 rounded-lg bg-[#0b0b0c] border border-white/15 text-xs font-medium text-[#f4f2ee] focus:outline-none focus:border-[#FF8C42]"
          />
        </div>
        <div>
          <label htmlFor="conv-currency" className="sr-only">
            Source country currency
          </label>
          <select
            id="conv-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="w-full h-9 px-2 rounded-lg bg-[#0b0b0c] border border-white/15 text-xs font-medium text-[#f4f2ee] focus:outline-none focus:border-[#FF8C42]"
          >
            {options.map((opt) => (
              <option key={opt.code} value={opt.code} className="bg-[#0b0b0c] text-[#f4f2ee]">
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-2.5 p-2.5 rounded-xl bg-[#0b0b0c] border border-white/10 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] text-[#ebe1d7]/55 truncate">
            {loading
              ? `Fetching ${currency}/INR rate…`
              : error
                ? error
                : rate !== null
                  ? `1 ${currency} = ₹${rate.toFixed(2)} INR`
                  : "—"}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-sm font-bold text-[#2AB39A]" aria-live="polite">
            {convertedInr !== null ? formatInr(convertedInr, convertedInr < 100 ? 2 : 0) : "—"}
          </p>
        </div>
      </div>
    </div>
  );
}

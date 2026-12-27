import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { enforceRateLimit, requireRouteAuth, sanitizePromptText } from "@/lib/apiSecurity";

const GenerateTripSchema = z.object({
  destination: z.string().min(1).max(200).optional(),
  days: z.coerce.number().int().min(1).max(14).optional().default(3),
  companions: z.string().max(50).optional().default("solo"),
  tripTypes: z.array(z.string().max(40)).max(10).optional().default([]),
  budget: z.string().max(50).optional().default("mid-range"),
  preferences: z
    .object({
      flights: z.boolean().optional(),
      hotels: z.boolean().optional(),
      dietary: z.array(z.string().max(40)).max(10).optional(),
      pace: z.string().max(40).optional(),
      mustSee: z.string().max(500).optional(),
    })
    .optional(),
  language: z.string().max(50).optional().default("English"),
});

// Static country to currency mapping (to avoid deprecated RestCountries API keys/network latency)
const COUNTRY_CURRENCY_MAP: Record<string, { code: string; symbol: string }> = {
  IN: { code: "INR", symbol: "₹" },
  US: { code: "USD", symbol: "$" },
  GB: { code: "GBP", symbol: "£" },
  FR: { code: "EUR", symbol: "€" },
  DE: { code: "EUR", symbol: "€" },
  IT: { code: "EUR", symbol: "€" },
  ES: { code: "EUR", symbol: "€" },
  NL: { code: "EUR", symbol: "€" },
  BE: { code: "EUR", symbol: "€" },
  GR: { code: "EUR", symbol: "€" },
  PT: { code: "EUR", symbol: "€" },
  IE: { code: "EUR", symbol: "€" },
  AT: { code: "EUR", symbol: "€" },
  FI: { code: "EUR", symbol: "€" },
  JP: { code: "JPY", symbol: "¥" },
  CN: { code: "CNY", symbol: "¥" },
  AU: { code: "AUD", symbol: "A$" },
  CA: { code: "CAD", symbol: "CA$" },
  SG: { code: "SGD", symbol: "S$" },
  TH: { code: "THB", symbol: "฿" },
  AE: { code: "AED", symbol: "AED" },
  MY: { code: "MYR", symbol: "RM" },
  ID: { code: "IDR", symbol: "Rp" },
  VN: { code: "VND", symbol: "₫" },
  NZ: { code: "NZD", symbol: "NZ$" },
  ZA: { code: "ZAR", symbol: "R" },
  KR: { code: "KRW", symbol: "₩" },
  CH: { code: "CHF", symbol: "CHF" },
  SE: { code: "SEK", symbol: "kr" },
  NO: { code: "NOK", symbol: "kr" },
  DK: { code: "DKK", symbol: "kr" },
  RU: { code: "RUB", symbol: "₽" },
  BR: { code: "BRL", symbol: "R$" },
  MX: { code: "MXN", symbol: "MX$" },
  TR: { code: "TRY", symbol: "₺" },
  SA: { code: "SAR", symbol: "﷼" },
  PH: { code: "PHP", symbol: "₱" },
  HK: { code: "HKD", symbol: "HK$" },
  TW: { code: "TWD", symbol: "NT$" },
  EG: { code: "EGP", symbol: "E£" },
  PK: { code: "PKR", symbol: "₨" },
  BD: { code: "BDT", symbol: "৳" },
  LK: { code: "LKR", symbol: "₨" },
  NP: { code: "NPR", symbol: "₨" },
  MV: { code: "MVR", symbol: "Rf" },
  IL: { code: "ILS", symbol: "₪" },
  PL: { code: "PLN", symbol: "zł" },
  HU: { code: "HUF", symbol: "Ft" },
  CZ: { code: "CZK", symbol: "Kč" },
  RO: { code: "RON", symbol: "lei" },
  UA: { code: "UAH", symbol: "₴" },
  CL: { code: "CLP", symbol: "CLP$" },
  CO: { code: "COP", symbol: "COL$" },
  PE: { code: "PEN", symbol: "S/." },
  AR: { code: "ARS", symbol: "ARS$" }
};

async function getCurrency(countryCode?: string): Promise<{ code: string; symbol: string }> {
  if (!countryCode) return { code: "USD", symbol: "$" };
  const codeUpper = countryCode.toUpperCase();
  return COUNTRY_CURRENCY_MAP[codeUpper] || { code: "USD", symbol: "$" };
}

// Geocode a destination using MapTiler's Geocoding API
async function geocodeDestination(destination: string): Promise<{ lat: number; lng: number; name: string; countryCode?: string }> {
  const maptilerKey = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
  if (!maptilerKey) return { lat: 35.6762, lng: 139.6503, name: destination };

  try {
    const encoded = encodeURIComponent(destination);
    const res = await fetch(
      `https://api.maptiler.com/geocoding/${encoded}.json?key=${maptilerKey}&limit=1`
    );
    const data = await res.json();
    if (data.features && data.features.length > 0) {
      const [lng, lat] = data.features[0].center;
      let countryCode = data.features[0].properties?.country_code || data.features[0].country_code;
      if (!countryCode && data.features[0].context) {
        const countryFeature = data.features[0].context.find((c: any  ) => c.id.startsWith("country") || c.country_code);
        if (countryFeature) countryCode = countryFeature.country_code || countryFeature.short_code;
      }
      return { lat, lng, name: data.features[0].place_name || destination, countryCode };
    }
  } catch (e) {
    console.error("Geocoding failed:", e);
  }
  return { lat: 35.6762, lng: 139.6503, name: destination };
}

export async function POST(req: NextRequest) {
  const authError = await requireRouteAuth();
  if (authError) return authError;

  const rateLimited = enforceRateLimit(req, "trips-generate", 15, 60_000);
  if (rateLimited) return rateLimited;

  const rawBody = await req.json().catch(() => null);
  const parsed = GenerateTripSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid trip generation request payload." },
      { status: 400 }
    );
  }

  const destination = sanitizePromptText(parsed.data.destination, 200) || "Paris, France";
  const days = parsed.data.days;
  const companions = sanitizePromptText(parsed.data.companions, 50) || "solo";
  const tripTypes = parsed.data.tripTypes.map((t) => sanitizePromptText(t, 40)).filter(Boolean);
  const budget = sanitizePromptText(parsed.data.budget, 50) || "mid-range";
  const preferences = {
    ...(parsed.data.preferences || {}),
    mustSee: sanitizePromptText(parsed.data.preferences?.mustSee, 500),
    pace: sanitizePromptText(parsed.data.preferences?.pace, 40) || "relaxed",
  };
  const language = sanitizePromptText(parsed.data.language, 50) || "English";

  // Geocode destination early so both AI and fallback can use it
  const geo = await geocodeDestination(destination);
  // Dynamically fetch actual local currency via RestCountries API using the country code
  const currency = await getCurrency(geo.countryCode);

  try {
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) {
      throw new Error("Gemini API is not configured. Please set GOOGLE_GENERATIVE_AI_API_KEY in your .env file.");
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const geminiModel = genAI.getGenerativeModel(
      {
        model: "gemini-2.5-flash",
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: SchemaType.OBJECT,
            properties: {
              tripTitle: { type: SchemaType.STRING },
              summary: { type: SchemaType.STRING },
              highlights: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
              destinationCoordinates: {
                type: SchemaType.OBJECT,
                properties: {
                  lat: { type: SchemaType.NUMBER },
                  lng: { type: SchemaType.NUMBER }
                },
                required: ["lat", "lng"]
              },
              estimatedTotalCost: {
                type: SchemaType.OBJECT,
                properties: {
                  min: { type: SchemaType.NUMBER },
                  max: { type: SchemaType.NUMBER },
                  perDayMin: { type: SchemaType.NUMBER },
                  perDayMax: { type: SchemaType.NUMBER },
                  currency: { type: SchemaType.STRING },
                  currencySymbol: { type: SchemaType.STRING },
                  breakdown: {
                    type: SchemaType.OBJECT,
                    properties: {
                      accommodation: { type: SchemaType.NUMBER },
                      food: { type: SchemaType.NUMBER },
                      activities: { type: SchemaType.NUMBER },
                      transport: { type: SchemaType.NUMBER }
                    },
                    required: ["accommodation", "food", "activities", "transport"]
                  },
                  budgetTips: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } }
                },
                required: ["min", "max", "perDayMin", "perDayMax", "currency", "currencySymbol", "breakdown", "budgetTips"]
              },
              recommendedRestaurants: {
                type: SchemaType.ARRAY,
                items: {
                  type: SchemaType.OBJECT,
                  properties: {
                    name: { type: SchemaType.STRING },
                    cuisine: { type: SchemaType.STRING },
                    priceRange: { type: SchemaType.STRING },
                    location: { type: SchemaType.STRING },
                    coordinates: {
                      type: SchemaType.OBJECT,
                      properties: {
                        lat: { type: SchemaType.NUMBER },
                        lng: { type: SchemaType.NUMBER }
                      },
                      required: ["lat", "lng"]
                    }
                  },
                  required: ["name", "cuisine", "priceRange", "location", "coordinates"]
                }
              },
              bestTimeToVisit: { type: SchemaType.STRING },
              packingEssentials: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
              famousFor: {
                type: SchemaType.ARRAY,
                items: { type: SchemaType.STRING }
              },
              mustSeeAttractions: {
                type: SchemaType.ARRAY,
                items: {
                  type: SchemaType.OBJECT,
                  properties: {
                    name: { type: SchemaType.STRING },
                    description: { type: SchemaType.STRING },
                    whyRecommend: { type: SchemaType.STRING },
                    coordinates: {
                      type: SchemaType.OBJECT,
                      properties: {
                        lat: { type: SchemaType.NUMBER },
                        lng: { type: SchemaType.NUMBER }
                      },
                      required: ["lat", "lng"]
                    }
                  },
                  required: ["name", "description", "whyRecommend", "coordinates"]
                }
              },
              days: {
                type: SchemaType.ARRAY,
                items: {
                  type: SchemaType.OBJECT,
                  properties: {
                    dayNumber: { type: SchemaType.NUMBER },
                    theme: { type: SchemaType.STRING },
                    weatherNote: { type: SchemaType.STRING },
                    meals: {
                      type: SchemaType.OBJECT,
                      properties: {
                        breakfast: {
                          type: SchemaType.OBJECT,
                          properties: {
                            suggestion: { type: SchemaType.STRING },
                            estimatedCost: { type: SchemaType.STRING }
                          },
                          required: ["suggestion", "estimatedCost"]
                        },
                        lunch: {
                          type: SchemaType.OBJECT,
                          properties: {
                            suggestion: { type: SchemaType.STRING },
                            estimatedCost: { type: SchemaType.STRING }
                          },
                          required: ["suggestion", "estimatedCost"]
                        },
                        dinner: {
                          type: SchemaType.OBJECT,
                          properties: {
                            suggestion: { type: SchemaType.STRING },
                            estimatedCost: { type: SchemaType.STRING }
                          },
                          required: ["suggestion", "estimatedCost"]
                        }
                      },
                      required: ["breakfast", "lunch", "dinner"]
                    },
                    activities: {
                      type: SchemaType.ARRAY,
                      items: {
                        type: SchemaType.OBJECT,
                        properties: {
                          id: { type: SchemaType.STRING },
                          time: { type: SchemaType.STRING },
                          period: { type: SchemaType.STRING },
                          name: { type: SchemaType.STRING },
                          location: { type: SchemaType.STRING },
                          coordinates: {
                            type: SchemaType.OBJECT,
                            properties: {
                              lat: { type: SchemaType.NUMBER },
                              lng: { type: SchemaType.NUMBER }
                            },
                            required: ["lat", "lng"]
                          },
                          duration: { type: SchemaType.STRING },
                          description: { type: SchemaType.STRING },
                          estimatedCost: { type: SchemaType.STRING },
                          category: { type: SchemaType.STRING },
                          tips: { type: SchemaType.STRING },
                          bookingRequired: { type: SchemaType.BOOLEAN },
                          transportToNext: {
                            type: SchemaType.OBJECT,
                            properties: {
                              mode: { type: SchemaType.STRING },
                              duration: { type: SchemaType.STRING },
                              cost: { type: SchemaType.STRING },
                              instructions: { type: SchemaType.STRING }
                            },
                            required: ["mode", "duration", "cost", "instructions"]
                          }
                        },
                        required: ["id", "time", "period", "name", "location", "coordinates", "duration", "description", "estimatedCost", "category", "tips", "bookingRequired", "transportToNext"]
                      }
                    }
                  },
                  required: ["dayNumber", "theme", "weatherNote", "meals", "activities"]
                }
              }
            },
            required: ["tripTitle", "summary", "highlights", "destinationCoordinates", "estimatedTotalCost", "recommendedRestaurants", "bestTimeToVisit", "packingEssentials", "famousFor", "mustSeeAttractions", "days"]
          },
          temperature: 0.7,
          topP: 0.9,
          maxOutputTokens: 65536,
        },
      },
      { apiVersion: "v1beta" }
    );

    // (currency already detected above)
    const numDays = Math.max(1, Number(days) || 3);

    const prompt = `
You are Plannora's expert AI travel planner.

CRITICAL: EVERY SINGLE STRING VALUE IN THE JSON RESPONSE MUST BE IN THE TARGET LANGUAGE (except JSON keys and technical activity "id" identifiers).
NO ENGLISH ALLOWED IF TARGET LANGUAGE IS NOT ENGLISH, EXCEPT FOR THE JSON KEYS AND TECHNICAL IDs.

TARGET LANGUAGE: ${language || "English"}

CONTEXT & INSTRUCTIONS:
- Generate a comprehensive, deeply detailed, practical, and inspiring ${numDays}-day travel itinerary from Day 1 through Day ${numDays}.
- EVERYTHING (Trip Title, Summary, Highlights, Packing List, Activity Names, Activity Descriptions, Locations, Cuisine Types, Tips, Meal Suggestions, Weather Notes, Budget Tips, etc.) MUST be in ${language || "English"}.
- Provide a rich 3-4 sentence trip summary capturing the trip's flow, atmosphere, and standout experiences.
- Include 5-6 specific trip highlights, 6-8 tailored packingEssentials, 5-7 famousFor items, 5-6 mustSeeAttractions with engaging descriptions and whyRecommend explanations, and 5-6 recommendedRestaurants matching the budget tier and dietary preferences.
- Include realistic perDayMin, perDayMax, and 4-5 practical local budgetTips inside estimatedTotalCost.
- EACH DAY (every single day from Day 1 through Day ${numDays}) MUST be a complete, well-paced full-day plan containing:
  - A descriptive day theme and a helpful weatherNote.
  - Specific breakfast, lunch, and dinner meal suggestions with real local venue names/dishes and estimatedCost.
  - STRICTLY 5 to 6 thoughtfully sequenced activities in the "activities" array for EVERY day (Morning, Midday, Afternoon, Late Afternoon/Sunset, and Evening/Night). Even when the pace is "relaxed", still include 5 unhurried, high-quality stops per day with comfortable timing—NEVER return only 2 or 3 activities for a day.
  - Never repeat the same landmark, museum, or venue across different days (including under alternate names).
  - For EACH activity, provide:
    - unique id (e.g. "day1_act1", "day1_act2")
    - realistic time (e.g. "09:30 AM") and period ("morning" | "afternoon" | "evening" | "night")
    - realistic duration (e.g. "2 hours")
    - vivid 2-3 sentence description detailing what to experience, local context, and why it fits the trip
    - practical insider tips (best timing, reservation/dress advice, or what to look out for)
    - bookingRequired boolean
    - realistic estimatedCost string in local currency (e.g. "${currency.symbol}1,500" or "Free")
    - transportToNext details (mode, duration, cost, instructions to reach the next activity)
- When TARGET LANGUAGE is English, use lowercase category tags from: "culture", "food", "nature", "adventure", "shopping", "relaxation".
- If the language is an Indian regional language (Hindi, Marathi, Bengali, Tamil, etc.), use the correct script and ensure natural phrasing.
- Transliterate names of people or specific brands if they don't have a direct translation, but keep them in the target script (e.g., use Devanagari for Hindi).

Trip Details:
- Destination: ${destination} (approximate center coordinates: lat ${geo.lat.toFixed(4)}, lng ${geo.lng.toFixed(4)})
- Duration: ${numDays} days
- Travel companions: ${companions}
- Trip vibe/type: ${tripTypes?.join(", ") || "General"}
- Budget tier: ${budget}
- Special preferences: ${JSON.stringify(preferences)}
  (Honor any mustSee requests and dietary restrictions carefully throughout the days and meal suggestions.)

IMPORTANT:
- All activity, restaurant, and attraction coordinates MUST be real, accurate coordinates near ${destination}.
- ALL monetary amounts MUST be in the LOCAL currency: ${currency.code} (${currency.symbol}).
- CRITICAL: Ensure the JSON is perfectly formatted. No trailing commas. No missing quotes.
- CRITICAL: You MUST properly escape all double quotes inside string values to prevent JSON parsing errors.

Return ONLY the JSON matching the provided schema.
`;

    let result;
    let lastError;
    let itinerary;
    
    // Retry logic: Try up to 3 times
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        result = await geminiModel.generateContent(prompt);
        if (!result) throw new Error("No result returned");

        const response = await result.response;
        const text = response.text();

        // Robust JSON extraction: find the first { and last } to ignore any AI conversational preamble
        const jsonStart = text.indexOf("{");
        const jsonEnd = text.lastIndexOf("}");
        if (jsonStart === -1 || jsonEnd === -1) {
          throw new Error("AI failed to provide a valid JSON structure");
        }
        
        let cleanJson = text.substring(jsonStart, jsonEnd + 1);
        
        // Remove unescaped control characters like tabs or newlines which break JSON.parse
        cleanJson = cleanJson.replace(/[\u0000-\u001F]+/g, " ");

        itinerary = JSON.parse(cleanJson);
        break; // Successfully parsed!
      } catch (err) {
        lastError = err;
        console.warn(`AI attempt ${attempt + 1} failed:`, err);
        if (attempt < 2) await new Promise(r => setTimeout(r, 1000)); // Wait 1s before retry
      }
    }

    if (!itinerary) throw lastError || new Error("Failed after retries");


    // Ensure destination coordinates are always set
    itinerary.destinationCoordinates = itinerary.destinationCoordinates || geo;
    // Ensure currency and per-day budget bounds are always populated
    if (itinerary.estimatedTotalCost) {
      itinerary.estimatedTotalCost.currency = itinerary.estimatedTotalCost.currency || currency.code;
      itinerary.estimatedTotalCost.currencySymbol = itinerary.estimatedTotalCost.currencySymbol || currency.symbol;
      if (typeof itinerary.estimatedTotalCost.perDayMin !== "number" && typeof itinerary.estimatedTotalCost.min === "number") {
        itinerary.estimatedTotalCost.perDayMin = Math.round(itinerary.estimatedTotalCost.min / numDays);
      }
      if (typeof itinerary.estimatedTotalCost.perDayMax !== "number" && typeof itinerary.estimatedTotalCost.max === "number") {
        itinerary.estimatedTotalCost.perDayMax = Math.round(itinerary.estimatedTotalCost.max / numDays);
      }
    }
    // Ensure every activity has a unique id
    if (Array.isArray(itinerary.days)) {
      itinerary.days = itinerary.days.map((day: any, dIdx: number) => ({
        ...day,
        dayNumber: day.dayNumber ?? dIdx + 1,
        activities: Array.isArray(day.activities)
          ? day.activities.map((act: any, aIdx: number) => ({
              ...act,
              id: act.id || `day_${day.dayNumber ?? dIdx + 1}_act_${aIdx + 1}`,
            }))
          : [],
      }));
    }
    // Normalize restaurant priceRange: replace $ / $$ / $$$ with local currency symbol
    if (itinerary.recommendedRestaurants && currency.symbol !== "$") {
      itinerary.recommendedRestaurants = itinerary.recommendedRestaurants.map((r: any  ) => ({
        ...r,
        priceRange: r.priceRange?.replace(/\$/g, currency.symbol)
      }));
    }

    return NextResponse.json({ success: true, itinerary });
  } catch (error: any) {
    console.error("Gemini generation error:", error);

    // Fallback to demo itinerary for ALL errors (quota, JSON parsing, API down, etc.)
    // This ensures the application never completely breaks and the user always gets a response.
    console.warn("Falling back to demo itinerary due to error.");
    return NextResponse.json({
      success: true,
      demo: true,
      itinerary: buildDemoItinerary(destination || "Paris, France", geo, days || 3, companions || "solo", budget || "mid-range", tripTypes || ["Culture"], currency, language),
    });
  }
}

function buildDemoItinerary(destination: string, geo: { lat: number; lng: number }, days: number, companions: string, budget: string, tripTypes: string[], currency: { code: string; symbol: string }, language?: string) {
  const lang = language?.toLowerCase() || "english";
  const isHindi = lang === "hindi";
  const isMarathi = lang === "marathi";
  
  const budgetMultiplier = budget === "luxury" ? 3 : budget === "budget" ? 0.5 : 1;
  const currencyScale: Record<string, number> = {
    INR: 80, JPY: 150, USD: 1, EUR: 0.92,
  };
  const scale = currencyScale[currency.code] || 1;
  const basePerDay = Math.round(150 * budgetMultiplier * scale);

  // Localization Maps
  const loc = {
    title: isHindi ? `${destination} की यात्रा` : isMarathi ? `${destination} सहल` : `${destination} Adventure`,
    summary: isHindi 
      ? `${destination} की एक अविश्वसनीय ${days} दिवसीय यात्रा, जो आपके लिए तैयार की गई है। (नोट: एआई अभी व्यस्त है, यह एक डेमो योजना है)`
      : isMarathi
      ? `${destination} ची एक अविश्वसनीय ${days} दिवसांची सहल, तुमच्यासाठी खास तयार केलेली. (टीप: AI सध्या व्यस्त आहे, ही एक नमुना योजना आहे)`
      : `An incredible ${days}-day journey through ${destination}. (Note: AI is busy, this is a demo)`,
    highlights: isHindi 
      ? [`${destination} के प्रमुख स्थलों का अन्वेषण करें`, "स्थानीय व्यंजनों का स्वाद लें", "सांस्कृतिक विरासत का अनुभव करें"]
      : isMarathi
      ? [`${destination} मधील प्रमुख ठिकाणांना भेट द्या`, "स्थानिक खाद्यपदार्थांचा आस्वाद घ्या", "सांस्कृतिक वारसा अनुभवा"]
      : ["Explore iconic landmarks", "Savor local cuisine", "Experience local culture"],
    packing: isHindi
      ? ["आरामदायक जूते", "पावर एडाप्टर", "हल्के कपड़े", "सनस्क्रीन"]
      : isMarathi
      ? ["आरामदायी शूज", "पॉवर अडॅप्टर", "हलके कपडे", "सनस्क्रीन"]
      : ["Comfortable shoes", "Power adapter", "Light layers", "Sunscreen"],
    dayTheme: isHindi ? "आगमन और अन्वेषण" : isMarathi ? "आगमन आणि शोध" : "Arrival & Discovery",
    act1Name: isHindi ? "शहर भ्रमण" : isMarathi ? "शहर दर्शन" : "City Walking Tour",
    act1Desc: isHindi ? "शहर के ऐतिहासिक केंद्र का भ्रमण।" : isMarathi ? "शहराच्या ऐतिहासिक भागाची सहल." : "Explore the historic center.",
    act2Name: isHindi ? "स्थानीय बाजार" : isMarathi ? "स्थानिक बाजार" : "Local Market",
    act2Desc: isHindi ? "प्रसिद्ध बाजारों में खरीदारी और स्ट्रीट फूड।" : isMarathi ? "प्रसिद्ध बाजारपेठेत खरेदी आणि स्ट्रीट फूड." : "Shopping and street food at famous markets.",
    categories: { culture: isHindi ? "संस्कृति" : isMarathi ? "संस्कृती" : "culture", food: isHindi ? "भोजन" : isMarathi ? "खाद्य" : "food" }
  };

  return {
    tripTitle: loc.title,
    summary: loc.summary,
    highlights: loc.highlights,
    destinationCoordinates: { lat: geo.lat, lng: geo.lng },
    estimatedTotalCost: {
      min: Math.round(basePerDay * days * 0.8),
      max: Math.round(basePerDay * days * 1.2),
      perDayMin: Math.round(basePerDay * 0.8),
      perDayMax: Math.round(basePerDay * 1.2),
      currency: currency.code,
      currencySymbol: currency.symbol,
      breakdown: {
        accommodation: Math.round(basePerDay * days * 0.4),
        food: Math.round(basePerDay * days * 0.25),
        activities: Math.round(basePerDay * days * 0.2),
        transport: Math.round(basePerDay * days * 0.1),
      },
      budgetTips: isHindi
        ? ["मुख्य आकर्षणों के टिकट पहले से ऑनलाइन बुक करें", "स्थानीय परिवहन और पैदल मार्गों का उपयोग करें"]
        : isMarathi
        ? ["प्रमुख ठिकाणांची तिकिटे आधीच ऑनलाइन बुक करा", "स्थानिक वाहतूक आणि पायी मार्गांचा वापर करा"]
        : ["Book major attractions in advance to avoid surge pricing", "Combine nearby neighborhood stops to save on local transit"],
    },
    recommendedRestaurants: [
      { 
        name: "Local Flavors", 
        cuisine: loc.categories.food, 
        priceRange: currency.symbol, 
        location: destination,
        coordinates: { lat: geo.lat + 0.003, lng: geo.lng - 0.002 }
      }
    ],
    bestTimeToVisit: isHindi ? "अक्टूबर से मार्च" : isMarathi ? "ऑक्टोबर ते मार्च" : "October to March",
    packingEssentials: loc.packing,
    famousFor: isHindi 
      ? ["स्थानीय संस्कृति", "ऐतिहासिक वास्तुकला", "स्वादिष्ट व्यंजन"]
      : isMarathi
      ? ["स्थानिक संस्कृती", "ऐतिहासिक वास्तू", "चवदार जेवण"]
      : ["Local Culture", "Historical Architecture", "Delicious Cuisine"],
    mustSeeAttractions: [
      {
        name: isHindi ? "ऐतिहासिक केंद्र" : isMarathi ? "ऐतिहासिक केंद्र" : "Historic Center",
        description: isHindi ? "शहर के सबसे पुराने और समृद्ध भाग का भ्रमण करें।" : isMarathi ? "शहराच्या सर्वात जुन्या भागाला भेट द्या." : "Explore the oldest and most culturally rich part of the city.",
        whyRecommend: isHindi ? "अद्भुत वास्तुकला और जीवंत माहौल के लिए।" : isMarathi ? "सुंदर वास्तुकला आणि वातावरणासाठी." : "For stunning architecture and vibrant local atmosphere.",
        coordinates: { lat: geo.lat + 0.002, lng: geo.lng + 0.003 }
      },
      {
        name: isHindi ? "स्थानीय संग्रहालय" : isMarathi ? "स्थानिक संग्रहालय" : "Local Museum",
        description: isHindi ? "यहाँ के समृद्ध इतिहास और कला को करीब से देखें।" : isMarathi ? "येथील समृद्ध इतिहास आणि कला जवळून पहा." : "Get a deep dive into the region's rich history and fine art.",
        whyRecommend: isHindi ? "ज्ञानवर्धक और समृद्ध अनुभव के लिए।" : isMarathi ? "ज्ञानवर्धक अनुभवासाठी." : "Highly educational and rich with cultural insights.",
        coordinates: { lat: geo.lat - 0.003, lng: geo.lng - 0.001 }
      }
    ],
    days: Array.from({ length: days }, (_, i) => ({
      dayNumber: i + 1,
      theme: loc.dayTheme,
      weatherNote: isHindi ? "हल्की धूप और सुहावना मौसम" : isMarathi ? "हल्के ऊन आणि आल्हाददायक हवामान" : "Pleasant skies, ideal for exploring",
      meals: {
        breakfast: { suggestion: isHindi ? "स्थानीय कैफे में नाश्ता" : isMarathi ? "स्थानिक कॅफेमध्ये नाश्ता" : "Artisanal local café breakfast", estimatedCost: `${currency.symbol}${Math.round(basePerDay * 0.08)}` },
        lunch: { suggestion: isHindi ? "पारंपरिक भोजनालय" : isMarathi ? "पारंपारिक भोजनालय" : "Traditional neighborhood bistro", estimatedCost: `${currency.symbol}${Math.round(basePerDay * 0.12)}` },
        dinner: { suggestion: isHindi ? "प्रसिद्ध स्थानीय रेस्तरां" : isMarathi ? "प्रसिद्ध स्थानिक रेस्टॉरंट" : "Signature regional dinner spot", estimatedCost: `${currency.symbol}${Math.round(basePerDay * 0.18)}` },
      },
      activities: [
        {
          id: `demo_${i}_1`,
          time: "09:30 AM",
          period: "morning",
          name: loc.act1Name,
          location: destination,
          coordinates: { lat: geo.lat + 0.001, lng: geo.lng + 0.001 },
          duration: "2 hours",
          description: loc.act1Desc,
          estimatedCost: `${currency.symbol}${Math.round(basePerDay * 0.05)}`,
          category: loc.categories.culture,
          tips: isHindi ? "सुबह जल्दी पहुंचने से भीड़ से बचा जा सकता है।" : isMarathi ? "सकाळी लवकर पोहोचल्यास गर्दी टाळता येते." : "Arrive early for quieter views and cooler morning light.",
          bookingRequired: false,
          transportToNext: { mode: "Walk", duration: "10 min", cost: "0", instructions: "Stroll toward the central cultural square." }
        },
        {
          id: `demo_${i}_2`,
          time: "12:00 PM",
          period: "afternoon",
          name: loc.act2Name,
          location: destination,
          coordinates: { lat: geo.lat - 0.002, lng: geo.lng + 0.002 },
          duration: "1.5 hours",
          description: loc.act2Desc,
          estimatedCost: `${currency.symbol}${Math.round(basePerDay * 0.1)}`,
          category: loc.categories.food,
          tips: isHindi ? "स्थानीय विशेषताओं का स्वाद जरूर लें।" : isMarathi ? "स्थानिक पदार्थांची चव नक्की घ्या." : "Ask locals for seasonal specialties.",
          bookingRequired: false,
          transportToNext: { mode: "Taxi", duration: "15 min", cost: `${currency.symbol}${Math.round(basePerDay * 0.03)}`, instructions: "Head to the heritage district." }
        },
        {
          id: `demo_${i}_3`,
          time: "03:00 PM",
          period: "afternoon",
          name: isHindi ? "संग्रहालय और कला दीर्घा" : isMarathi ? "संग्रहालय आणि कला दालन" : "Heritage Museum & Gallery",
          location: destination,
          coordinates: { lat: geo.lat + 0.003, lng: geo.lng - 0.002 },
          duration: "2 hours",
          description: isHindi ? "स्थानीय इतिहास, कला और सांस्कृतिक धरोहर को करीब से जानें।" : isMarathi ? "स्थानिक इतिहास, कला आणि सांस्कृतिक वारसा जवळून अनुभवा." : "Explore regional history, curated art exhibitions, and architectural highlights.",
          estimatedCost: `${currency.symbol}${Math.round(basePerDay * 0.08)}`,
          category: loc.categories.culture,
          tips: isHindi ? "ऑडियो गाइड लेना उपयोगी रहेगा।" : isMarathi ? "ऑडिओ गाईड घेणे फायदेशीर ठरेल." : "Pick up an audio guide at the entrance for deeper context.",
          bookingRequired: true,
          transportToNext: { mode: "Walk", duration: "15 min", cost: "0", instructions: "Walk toward the scenic promenade." }
        },
        {
          id: `demo_${i}_4`,
          time: "06:00 PM",
          period: "evening",
          name: isHindi ? "सूर्यास्त सैर और रात्रि भोजन" : isMarathi ? "सूर्यास्त भटकंती आणि रात्रीचे जेवण" : "Sunset Promenade & Evening Dining",
          location: destination,
          coordinates: { lat: geo.lat - 0.003, lng: geo.lng - 0.003 },
          duration: "2.5 hours",
          description: isHindi ? "शाम के सुंदर दृश्य का आनंद लें और स्थानीय व्यंजनों के साथ दिन का समापन करें।" : isMarathi ? "संध्याकाळच्या निसर्गरम्य दृश्याचा आनंद घ्या आणि स्थानिक जेवणासह दिवसाची सांगता करा." : "Take in golden-hour views before concluding the evening with a relaxed regional dinner.",
          estimatedCost: `${currency.symbol}${Math.round(basePerDay * 0.15)}`,
          category: loc.categories.food,
          tips: isHindi ? "सूर्यास्त से 30 मिनट पहले पहुंचें।" : isMarathi ? "सूर्यास्ताच्या ३० मिनिटे आधी पोहोचा." : "Arrive 30 minutes before sunset for the best viewpoints.",
          bookingRequired: false,
          transportToNext: { mode: "Taxi", duration: "15 min", cost: `${currency.symbol}${Math.round(basePerDay * 0.03)}`, instructions: "Return to your hotel." }
        }
      ]
    }))
  };
}

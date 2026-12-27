import { NextRequest, NextResponse } from "next/server";
import { escapeXml } from "@/lib/apiSecurity";

interface PhotoItem {
  id: string;
  urls: {
    regular: string;
    small: string;
  };
  alt_description: string;
}

// In-memory cache to store resolved image URLs across requests
const SINGLE_CACHE: Record<string, string> = {};
const GALLERY_CACHE: Record<string, PhotoItem[]> = {};

// Curated high-resolution destination photo dictionary for top travel locations
// Curated high-resolution destination photo dictionary for top travel locations
const CURATED_DESTINATION_MAP: Record<string, PhotoItem[]> = {
  delhi: [
    { id: "del_1", urls: { regular: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=1200&q=80", small: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&q=80" }, alt_description: "India Gate, New Delhi" },
    { id: "del_2", urls: { regular: "https://images.unsplash.com/photo-1592639296346-560c37a0f711?w=1200&q=80", small: "https://images.unsplash.com/photo-1592639296346-560c37a0f711?w=600&q=80" }, alt_description: "Humayun Tomb, Delhi" },
    { id: "del_3", urls: { regular: "https://images.unsplash.com/photo-1571536802807-30451e3955d8?w=1200&q=80", small: "https://images.unsplash.com/photo-1571536802807-30451e3955d8?w=600&q=80" }, alt_description: "Qutub Minar, Delhi" },
  ],
  "new delhi": [
    { id: "del_1", urls: { regular: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=1200&q=80", small: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&q=80" }, alt_description: "India Gate, New Delhi" },
    { id: "del_2", urls: { regular: "https://images.unsplash.com/photo-1592639296346-560c37a0f711?w=1200&q=80", small: "https://images.unsplash.com/photo-1592639296346-560c37a0f711?w=600&q=80" }, alt_description: "Humayun Tomb, Delhi" },
    { id: "del_3", urls: { regular: "https://images.unsplash.com/photo-1571536802807-30451e3955d8?w=1200&q=80", small: "https://images.unsplash.com/photo-1571536802807-30451e3955d8?w=600&q=80" }, alt_description: "Qutub Minar, Delhi" },
  ],
  goa: [
    { id: "goa_1", urls: { regular: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=1200&q=80", small: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=600&q=80" }, alt_description: "Goa Tropical Beach" },
    { id: "goa_2", urls: { regular: "https://images.unsplash.com/photo-1587922546307-776227941871?w=1200&q=80", small: "https://images.unsplash.com/photo-1587922546307-776227941871?w=600&q=80" }, alt_description: "Goa Coastline" },
    { id: "goa_3", urls: { regular: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=1200&q=80", small: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=600&q=80" }, alt_description: "Goa Palms and Sunset" },
  ],
  shimla: [
    { id: "shm_1", urls: { regular: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=1200&q=80", small: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=600&q=80" }, alt_description: "Landscape of Shimla" },
    { id: "shm_2", urls: { regular: "https://images.unsplash.com/photo-1597074866923-dc0589150358?w=1200&q=80", small: "https://images.unsplash.com/photo-1597074866923-dc0589150358?w=600&q=80" }, alt_description: "The Ridge, Shimla" },
    { id: "shm_3", urls: { regular: "https://images.unsplash.com/photo-1562670652-e5947bddb335?w=1200&q=80", small: "https://images.unsplash.com/photo-1562670652-e5947bddb335?w=600&q=80" }, alt_description: "Shimla Himalayan Hills" },
  ],
  mumbai: [
    { id: "mum_1", urls: { regular: "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=1200&q=80", small: "https://images.unsplash.com/photo-1570168007204-dfb528c6958f?w=600&q=80" }, alt_description: "Gateway of India, Mumbai" },
    { id: "mum_2", urls: { regular: "https://images.unsplash.com/photo-1567157577867-05ccb1388e66?w=1200&q=80", small: "https://images.unsplash.com/photo-1567157577867-05ccb1388e66?w=600&q=80" }, alt_description: "Marine Drive, Mumbai" },
    { id: "mum_3", urls: { regular: "https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?w=1200&q=80", small: "https://images.unsplash.com/photo-1529253355930-ddbe423a2ac7?w=600&q=80" }, alt_description: "Mumbai Skyline" },
  ],
  jaipur: [
    { id: "jai_1", urls: { regular: "https://images.unsplash.com/photo-1599661046289-e31897846e41?w=1200&q=80", small: "https://images.unsplash.com/photo-1599661046289-e31897846e41?w=600&q=80" }, alt_description: "Hawa Mahal, Jaipur" },
    { id: "jai_2", urls: { regular: "https://images.unsplash.com/photo-1603201667141-5a2d4c673378?w=1200&q=80", small: "https://images.unsplash.com/photo-1603201667141-5a2d4c673378?w=600&q=80" }, alt_description: "Amer Fort, Jaipur" },
    { id: "jai_3", urls: { regular: "https://images.unsplash.com/photo-1524230507669-5ff97982bb5e?w=1200&q=80", small: "https://images.unsplash.com/photo-1524230507669-5ff97982bb5e?w=600&q=80" }, alt_description: "Pink City Fort, Jaipur" },
  ],
  agra: [
    { id: "agr_1", urls: { regular: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=1200&q=80", small: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=600&q=80" }, alt_description: "Taj Mahal, Agra" },
    { id: "agr_2", urls: { regular: "https://images.unsplash.com/photo-1548013146-72479768bada?w=1200&q=80", small: "https://images.unsplash.com/photo-1548013146-72479768bada?w=600&q=80" }, alt_description: "Taj Mahal View" },
    { id: "agr_3", urls: { regular: "https://images.unsplash.com/photo-1585135497273-1a86b09fe70e?w=1200&q=80", small: "https://images.unsplash.com/photo-1585135497273-1a86b09fe70e?w=600&q=80" }, alt_description: "Agra Fort" },
  ],
  "taj mahal": [
    { id: "agr_1", urls: { regular: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=1200&q=80", small: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=600&q=80" }, alt_description: "Taj Mahal, Agra" },
    { id: "agr_2", urls: { regular: "https://images.unsplash.com/photo-1548013146-72479768bada?w=1200&q=80", small: "https://images.unsplash.com/photo-1548013146-72479768bada?w=600&q=80" }, alt_description: "Taj Mahal View" },
    { id: "agr_3", urls: { regular: "https://images.unsplash.com/photo-1585135497273-1a86b09fe70e?w=1200&q=80", small: "https://images.unsplash.com/photo-1585135497273-1a86b09fe70e?w=600&q=80" }, alt_description: "Agra Fort" },
  ],
  dubai: [
    { id: "dxb_1", urls: { regular: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1200&q=80", small: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=600&q=80" }, alt_description: "Burj Khalifa, Dubai" },
    { id: "dxb_2", urls: { regular: "https://images.unsplash.com/photo-1580674684081-7617fbf3d745?w=1200&q=80", small: "https://images.unsplash.com/photo-1580674684081-7617fbf3d745?w=600&q=80" }, alt_description: "Dubai Marina Skyline" },
    { id: "dxb_3", urls: { regular: "https://images.unsplash.com/photo-1526495124232-a04e1849168c?w=1200&q=80", small: "https://images.unsplash.com/photo-1526495124232-a04e1849168c?w=600&q=80" }, alt_description: "Palm Jumeirah, Dubai" },
  ],
  manali: [
    { id: "mnl_1", urls: { regular: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=1200&q=80", small: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=600&q=80" }, alt_description: "Manali Town Valley" },
    { id: "mnl_2", urls: { regular: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?w=1200&q=80", small: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?w=600&q=80" }, alt_description: "Snowy Manali Mountains" },
    { id: "mnl_3", urls: { regular: "https://images.unsplash.com/photo-1597074866923-dc0589150358?w=1200&q=80", small: "https://images.unsplash.com/photo-1597074866923-dc0589150358?w=600&q=80" }, alt_description: "Solang Valley Manali" },
  ],
  paris: [
    { id: "par_1", urls: { regular: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1200&q=80", small: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&q=80" }, alt_description: "Eiffel Tower, Paris" },
    { id: "par_2", urls: { regular: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=1200&q=80", small: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=600&q=80" }, alt_description: "Louvre Museum, Paris" },
    { id: "par_3", urls: { regular: "https://images.unsplash.com/photo-1431274172761-fca41d930114?w=1200&q=80", small: "https://images.unsplash.com/photo-1431274172761-fca41d930114?w=600&q=80" }, alt_description: "Paris Streets" },
  ],
  tokyo: [
    { id: "tky_1", urls: { regular: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1200&q=80", small: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&q=80" }, alt_description: "Tokyo Tower & Skyline" },
    { id: "tky_2", urls: { regular: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=1200&q=80", small: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600&q=80" }, alt_description: "Shinjuku Neon Lights" },
    { id: "tky_3", urls: { regular: "https://images.unsplash.com/photo-1536098561742-ca998e48cbcc?w=1200&q=80", small: "https://images.unsplash.com/photo-1536098561742-ca998e48cbcc?w=600&q=80" }, alt_description: "Sensō-ji Temple Tokyo" },
  ],
  kyoto: [
    { id: "kyt_1", urls: { regular: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&q=80", small: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&q=80" }, alt_description: "Pagoda & Gardens, Kyoto" },
    { id: "kyt_2", urls: { regular: "https://images.unsplash.com/photo-1492571350019-22de08371fd3?w=1200&q=80", small: "https://images.unsplash.com/photo-1492571350019-22de08371fd3?w=600&q=80" }, alt_description: "Kiyomizu-dera Kyoto" },
    { id: "kyt_3", urls: { regular: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=1200&q=80", small: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600&q=80" }, alt_description: "Fushimi Inari Torii Gates" },
  ],
  bali: [
    { id: "bli_1", urls: { regular: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1200&q=80", small: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600&q=80" }, alt_description: "Pura Lempuyang Temple, Bali" },
    { id: "bli_2", urls: { regular: "https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?w=1200&q=80", small: "https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?w=600&q=80" }, alt_description: "Ubud Rice Terraces Bali" },
    { id: "bli_3", urls: { regular: "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=1200&q=80", small: "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=600&q=80" }, alt_description: "Nusa Penida Coast Bali" },
  ],
  "new york": [
    { id: "nyc_1", urls: { regular: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=1200&q=80", small: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=600&q=80" }, alt_description: "Manhattan & Brooklyn Bridge" },
    { id: "nyc_2", urls: { regular: "https://images.unsplash.com/photo-1534430480872-3498386e7856?w=1200&q=80", small: "https://images.unsplash.com/photo-1534430480872-3498386e7856?w=600&q=80" }, alt_description: "Times Square New York" },
    { id: "nyc_3", urls: { regular: "https://images.unsplash.com/photo-1518391846015-55a9cc003b25?w=1200&q=80", small: "https://images.unsplash.com/photo-1518391846015-55a9cc003b25?w=600&q=80" }, alt_description: "Statue of Liberty New York" },
  ],
  london: [
    { id: "ldn_1", urls: { regular: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1200&q=80", small: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&q=80" }, alt_description: "Big Ben & Thames London" },
    { id: "ldn_2", urls: { regular: "https://images.unsplash.com/photo-1520986606214-8b456906c813?w=1200&q=80", small: "https://images.unsplash.com/photo-1520986606214-8b456906c813?w=600&q=80" }, alt_description: "Tower Bridge London" },
    { id: "ldn_3", urls: { regular: "https://images.unsplash.com/photo-1486299267070-83823f5448dd?w=1200&q=80", small: "https://images.unsplash.com/photo-1486299267070-83823f5448dd?w=600&q=80" }, alt_description: "London Eye" },
  ],
  rome: [
    { id: "rom_1", urls: { regular: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=1200&q=80", small: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&q=80" }, alt_description: "Colosseum, Rome" },
    { id: "rom_2", urls: { regular: "https://images.unsplash.com/photo-1529260830199-42c24126f198?w=1200&q=80", small: "https://images.unsplash.com/photo-1529260830199-42c24126f198?w=600&q=80" }, alt_description: "Rome Trevi Fountain" },
    { id: "rom_3", urls: { regular: "https://images.unsplash.com/photo-1515542622106-78bda8ba0e5b?w=1200&q=80", small: "https://images.unsplash.com/photo-1515542622106-78bda8ba0e5b?w=600&q=80" }, alt_description: "St Peter Square Rome" },
  ],
  sydney: [
    { id: "syd_1", urls: { regular: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=1200&q=80", small: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=600&q=80" }, alt_description: "Sydney Opera House" },
    { id: "syd_2", urls: { regular: "https://images.unsplash.com/photo-1549180030-48bf079fb38a?w=1200&q=80", small: "https://images.unsplash.com/photo-1549180030-48bf079fb38a?w=600&q=80" }, alt_description: "Sydney Harbour Bridge" },
    { id: "syd_3", urls: { regular: "https://images.unsplash.com/photo-1528072164453-f4e8ef0d475a?w=1200&q=80", small: "https://images.unsplash.com/photo-1528072164453-f4e8ef0d475a?w=600&q=80" }, alt_description: "Sydney Skyline" },
  ],
  barcelona: [
    { id: "bcn_1", urls: { regular: "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=1200&q=80", small: "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=600&q=80" }, alt_description: "Sagrada Familia, Barcelona" },
    { id: "bcn_2", urls: { regular: "https://images.unsplash.com/photo-1583422409516-2895a77efded?w=1200&q=80", small: "https://images.unsplash.com/photo-1583422409516-2895a77efded?w=600&q=80" }, alt_description: "Park Guell Barcelona" },
    { id: "bcn_3", urls: { regular: "https://images.unsplash.com/photo-1523531294919-4bcd7c65e216?w=1200&q=80", small: "https://images.unsplash.com/photo-1523531294919-4bcd7c65e216?w=600&q=80" }, alt_description: "Barcelona Architecture" },
  ]
};

async function fetchFromUnsplash(query: string, count: number = 3): Promise<PhotoItem[]> {
  const clientKey = process.env.NEXT_PUBLIC_UNSPLASH_ACCESS_KEY || process.env.UNSPLASH_ACCESS_KEY;
  if (!clientKey) return [];
  try {
    const cleanQuery = query.split(",")[0].trim();
    const res = await fetch(
      `https://api.unsplash.com/search/photos?query=${encodeURIComponent(cleanQuery + " travel landmark")}&client_id=${clientKey}&per_page=${count}`,
      { next: { revalidate: 86400 } }
    );
    if (res.ok) {
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        return data.results.map((item: any, idx: number) => ({
          id: item.id || `uns_${idx}`,
          urls: {
            regular: item.urls?.regular || item.urls?.full || item.urls?.small,
            small: item.urls?.small || item.urls?.thumb || item.urls?.regular,
          },
          alt_description: item.alt_description || item.description || query,
        }));
      }
    }
  } catch (e) {
    console.warn("Unsplash API fetch failed:", e);
  }
  return [];
}

const COUNTRY_NAME_ALIASES: Record<string, string> = {
  "côte d'ivoire": "Ivory Coast",
  "cote d'ivoire": "Ivory Coast",
  "congo (democratic republic)": "Democratic Republic of the Congo",
  "congo (democratic republic of the)": "Democratic Republic of the Congo",
  "democratic republic of the congo": "Democratic Republic of the Congo",
  "congo": "Republic of the Congo",
  "republic of the congo": "Republic of the Congo",
  "central african republic": "Central African Republic",
  "chad": "Chad",
  "comoros": "Comoros",
  "cook islands": "Cook Islands",
  "costa rica": "Costa Rica",
  "czechia": "Czech Republic",
  "eswatini": "Eswatini",
  "timor-leste": "East Timor",
  "cabo verde": "Cape Verde",
  "north macedonia": "North Macedonia",
  "state of palestine": "Palestine",
  "palestine": "Palestine",
  "syrian arab republic": "Syria",
  "lao people's democratic republic": "Laos",
  "viet nam": "Vietnam",
  "russian federation": "Russia",
  "united states of america": "United States",
  "united kingdom of great britain and northern ireland": "United Kingdom",
  "tanzania, united republic of": "Tanzania",
  "bolivia (plurinational state of)": "Bolivia",
  "venezuela (bolivarian republic of)": "Venezuela",
  "micronesia (federated states of)": "Micronesia",
  "moldova (republic of)": "Moldova",
  "brunei darussalam": "Brunei",
  "iran (islamic republic of)": "Iran",
  "korea (republic of)": "South Korea",
  "korea (democratic people's republic of)": "North Korea",
};

function resolveCountryQuery(rawName: string): string[] {
  const lower = rawName.toLowerCase().trim();
  const alias = COUNTRY_NAME_ALIASES[lower];
  
  const cleaned = rawName
    .replace(/\s*\(.*?\)\s*/g, "")
    .replace(/,.*$/, "")
    .replace(/\b(Republic of|Kingdom of|Federated States of|Islamic Republic of|Plurinational State of|State of|Union of|United Republic of|People's Democratic Republic of|Democratic Republic of the|Democratic Republic of|Commonwealth of)\b/gi, "")
    .trim();

  const set = new Set<string>();
  if (alias) set.add(alias);
  if (cleaned) set.add(cleaned);
  if (rawName) set.add(rawName);

  return Array.from(set);
}

async function fetchFromWikipedia(query: string, count: number = 3): Promise<PhotoItem[]> {
  const rawQuery = query.split(",")[0].trim();
  const searchCandidates = resolveCountryQuery(rawQuery);
  const images: PhotoItem[] = [];

  for (const candidate of searchCandidates) {
    if (images.length >= count) break;

    // 1. Direct Wikipedia REST summary API for official lead country/city image
    try {
      const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(candidate)}`;
      const summaryRes = await fetch(summaryUrl, {
        headers: { "User-Agent": "PlannoraTravelApp/1.0 (contact@plannora.co.in)" },
        next: { revalidate: 86400 },
      });
      if (summaryRes.ok) {
        const summaryData = await summaryRes.json();
        const src = summaryData?.thumbnail?.source || summaryData?.originalimage?.source;
        if (src && !src.toLowerCase().endsWith(".svg")) {
          if (!images.some((existing) => existing.urls.regular === src)) {
            images.push({
              id: `wiki_summary_${summaryData.pageid || candidate}`,
              urls: { regular: src, small: src },
              alt_description: summaryData.title || candidate,
            });
          }
        }
      }
    } catch (e) {
      // Continue to search endpoint
    }

    if (images.length < count) {
      try {
        const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(candidate + " country landmark landscape")}&gsrlimit=12&prop=pageimages&pithumbsize=1200&format=json`;
        const res = await fetch(searchUrl, {
          headers: { "User-Agent": "PlannoraTravelApp/1.0 (contact@plannora.co.in)" },
          next: { revalidate: 86400 },
        });
        if (res.ok) {
          const data = await res.json();
          const pages = data?.query?.pages || {};

          for (const k of Object.keys(pages)) {
            const page = pages[k];
            const src = page?.thumbnail?.source;
            const title = page?.title || "";
            const lowerTitle = title.toLowerCase();

            if (
              src &&
              !src.toLowerCase().endsWith(".svg") &&
              !lowerTitle.includes("list of") &&
              !lowerTitle.includes("disambiguation") &&
              !lowerTitle.includes("demographics") &&
              !lowerTitle.includes("flag of") &&
              !lowerTitle.includes("coat of arms") &&
              !lowerTitle.includes("sign") &&
              !lowerTitle.includes("poster")
            ) {
              if (!images.some((existing) => existing.urls.regular === src)) {
                images.push({
                  id: `wiki_${k}`,
                  urls: { regular: src, small: src },
                  alt_description: `${title} - ${candidate}`,
                });
              }
            }
            if (images.length >= count) break;
          }
        }
      } catch (e) {
        console.warn("Wikipedia search failed:", e);
      }
    }
  }

  return images;
}

function generateDestinationSvg(destinationName: string, index: number = 0): string {
  const rawName = destinationName ? destinationName.split(",")[0].trim() : "Destination";
  const cleanName = escapeXml(rawName.slice(0, 64));

  const THEMES = [
    { bg1: "#0F172A", bg2: "#1E293B", accent1: "#FF7E5F", accent2: "#FEB47B" },
    { bg1: "#0A0F1C", bg2: "#1E1B4B", accent1: "#00F5FF", accent2: "#7B2CBF" },
    { bg1: "#111827", bg2: "#064E3B", accent1: "#10B981", accent2: "#3B82F6" },
    { bg1: "#1F1924", bg2: "#4C1D95", accent1: "#F43F5E", accent2: "#FB923C" },
  ];

  const theme = THEMES[index % THEMES.length];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
    <defs>
      <linearGradient id="bg_${index}" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${theme.bg1}"/>
        <stop offset="100%" stop-color="${theme.bg2}"/>
      </linearGradient>
      <linearGradient id="accent_${index}" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${theme.accent1}"/>
        <stop offset="100%" stop-color="${theme.accent2}"/>
      </linearGradient>
      <radialGradient id="glow_${index}" cx="50%" cy="40%" r="60%">
        <stop offset="0%" stop-color="${theme.accent1}" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="${theme.bg1}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1200" height="800" fill="url(#bg_${index})"/>
    <rect width="1200" height="800" fill="url(#glow_${index})"/>
    
    <circle cx="600" cy="360" r="240" fill="url(#accent_${index})" opacity="0.12"/>
    <path d="M 0 550 Q 300 450 600 550 T 1200 550 L 1200 800 L 0 800 Z" fill="${theme.accent1}" opacity="0.08"/>
    <path d="M 0 620 Q 400 520 800 620 T 1200 600 L 1200 800 L 0 800 Z" fill="${theme.accent2}" opacity="0.12"/>
    
    <g transform="translate(600, 330) scale(1.6)" opacity="0.9">
      <circle cx="0" cy="0" r="32" fill="none" stroke="url(#accent_${index})" stroke-width="3"/>
      <polygon points="0,-22 7,0 0,5 -7,0" fill="${theme.accent1}"/>
      <polygon points="0,22 7,0 0,-5 -7,0" fill="${theme.accent2}" opacity="0.6"/>
    </g>
    
    <text x="600" y="440" text-anchor="middle" font-family="system-ui, -apple-system, BlinkMacSystemFont, sans-serif" font-weight="800" font-size="54" fill="#FFFFFF" letter-spacing="3">
      ${cleanName.toUpperCase()}
    </text>
    <text x="600" y="485" text-anchor="middle" font-family="system-ui, -apple-system, BlinkMacSystemFont, sans-serif" font-weight="600" font-size="18" fill="${theme.accent1}" letter-spacing="6" opacity="0.9">
      EXPLORE DESTINATION
    </text>
  </svg>`;
}

async function proxyRemoteImage(url: string, fallbackName: string, index: number): Promise<NextResponse> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
      },
    });

    if (res.ok) {
      const arrayBuffer = await res.arrayBuffer();
      const contentType = res.headers.get("content-type") || "image/jpeg";
      return new NextResponse(arrayBuffer, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        },
      });
    }
  } catch (e) {
    console.warn("Failed to proxy remote image:", url, e);
  }

  // Fallback to crisp SVG vector card
  const svg = generateDestinationSvg(fallbackName, index);
  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("query") || "Travel";
  const format = searchParams.get("format");
  const isRaw = searchParams.get("raw") === "true";
  const indexParam = parseInt(searchParams.get("index") || "0", 10);
  const index = Math.max(indexParam, 0);
  const countParam = parseInt(searchParams.get("count") || "1", 10);
  const count = Math.min(Math.max(countParam, 1), 6);

  const cleanKey = query.toLowerCase().split(",")[0].trim();
  const cacheKey = `${cleanKey}_${count}`;

  const curated = CURATED_DESTINATION_MAP[cleanKey];

  const NEUTRAL_LANDSCAPE_POOL = [
    "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1200&q=80",
    "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1200&q=80",
    "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&q=80",
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&q=80",
    "https://images.unsplash.com/photo-1519046904884-53103b34b206?w=1200&q=80",
    "https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=1200&q=80",
  ];

  // Raw Image Byte Streaming Mode (Same-Origin Image Proxy)
  if (isRaw || (!format && searchParams.has("index"))) {
    let targetUrl = "";
    if (curated && curated.length > index && curated[index]?.urls?.regular) {
      targetUrl = curated[index].urls.regular;
    }

    if (!targetUrl) {
      const unsplashRes = await fetchFromUnsplash(query, index + 1);
      if (unsplashRes.length > index) {
        targetUrl = unsplashRes[index].urls.regular;
      }
    }

    if (!targetUrl) {
      const wikiRes = await fetchFromWikipedia(query, index + 1);
      if (wikiRes.length > index) {
        targetUrl = wikiRes[index].urls.regular;
      }
    }

    if (!targetUrl) {
      const hash = (cleanKey.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) + index) % NEUTRAL_LANDSCAPE_POOL.length;
      targetUrl = NEUTRAL_LANDSCAPE_POOL[hash];
    }

    return proxyRemoteImage(targetUrl, query, index);
  }

  // JSON Mode returning same-origin proxied image URLs
  if (format === "json") {
    let rawItems: PhotoItem[] = [];

    if (curated && curated.length > 0) {
      rawItems = curated.slice(0, count);
    } else if (GALLERY_CACHE[cacheKey]) {
      rawItems = GALLERY_CACHE[cacheKey];
    } else {
      let images = await fetchFromUnsplash(query, count);
      if (images.length < count) {
        const wikiImages = await fetchFromWikipedia(query, count - images.length);
        images = [...images, ...wikiImages];
      }

      if (images.length < count) {
        const remainingNeeded = count - images.length;
        for (let i = 0; i < remainingNeeded; i++) {
          const hash = (cleanKey.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) + i) % NEUTRAL_LANDSCAPE_POOL.length;
          images.push({
            id: `fb_${i}`,
            urls: { regular: NEUTRAL_LANDSCAPE_POOL[hash], small: NEUTRAL_LANDSCAPE_POOL[hash] },
            alt_description: query,
          });
        }
      }

      GALLERY_CACHE[cacheKey] = images;
      rawItems = images;
    }

    const proxiedImages = rawItems.map((item, idx) => ({
      id: item.id || `img_${idx}`,
      urls: {
        regular: `/api/images?query=${encodeURIComponent(query)}&index=${idx}&raw=true`,
        small: `/api/images?query=${encodeURIComponent(query)}&index=${idx}&raw=true`,
      },
      alt_description: item.alt_description || query,
    }));

    return NextResponse.json({ success: true, query, images: proxiedImages });
  }

  // Legacy single image redirect/proxy mode (used by `<img src="/api/images?query=..." />`)
  let targetUrl = "";
  if (curated && curated.length > 0 && curated[0]?.urls?.regular) {
    targetUrl = curated[0].urls.regular;
  }

  if (!targetUrl) {
    const unsplashRes = await fetchFromUnsplash(query, 1);
    if (unsplashRes.length > 0) {
      targetUrl = unsplashRes[0].urls.regular;
    }
  }

  if (!targetUrl) {
    const wikiRes = await fetchFromWikipedia(query, 1);
    if (wikiRes.length > 0) {
      targetUrl = wikiRes[0].urls.regular;
    }
  }

  if (!targetUrl) {
    const hash = cleanKey.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    targetUrl = NEUTRAL_LANDSCAPE_POOL[hash % NEUTRAL_LANDSCAPE_POOL.length];
  }

  return proxyRemoteImage(targetUrl, query, 0);
}

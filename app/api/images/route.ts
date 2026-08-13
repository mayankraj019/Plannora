import { NextRequest, NextResponse } from "next/server";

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
const CURATED_DESTINATION_MAP: Record<string, PhotoItem[]> = {
  delhi: [
    { id: "del_1", urls: { regular: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=1200&q=80", small: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&q=80" }, alt_description: "India Gate, New Delhi" },
    { id: "del_2", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Forecourt%2C_Rashtrapati_Bhavan_-_1.jpg/1280px-Forecourt%2C_Rashtrapati_Bhavan_-_1.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Forecourt%2C_Rashtrapati_Bhavan_-_1.jpg/1280px-Forecourt%2C_Rashtrapati_Bhavan_-_1.jpg" }, alt_description: "Rashtrapati Bhavan, New Delhi" },
    { id: "del_3", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/c/c2/New_Delhi_Temple.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/c/c2/New_Delhi_Temple.jpg" }, alt_description: "Akshardham Temple, New Delhi" },
  ],
  "new delhi": [
    { id: "del_1", urls: { regular: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=1200&q=80", small: "https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&q=80" }, alt_description: "India Gate, New Delhi" },
    { id: "del_2", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Forecourt%2C_Rashtrapati_Bhavan_-_1.jpg/1280px-Forecourt%2C_Rashtrapati_Bhavan_-_1.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Forecourt%2C_Rashtrapati_Bhavan_-_1.jpg/1280px-Forecourt%2C_Rashtrapati_Bhavan_-_1.jpg" }, alt_description: "Rashtrapati Bhavan, New Delhi" },
    { id: "del_3", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/c/c2/New_Delhi_Temple.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/c/c2/New_Delhi_Temple.jpg" }, alt_description: "Akshardham Temple, New Delhi" },
  ],
  goa: [
    { id: "goa_1", urls: { regular: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=1200&q=80", small: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?w=600&q=80" }, alt_description: "Goa Tropical Beach" },
    { id: "goa_2", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/BeachFun.jpg/1280px-BeachFun.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/BeachFun.jpg/1280px-BeachFun.jpg" }, alt_description: "Goa Coastline" },
    { id: "goa_3", urls: { regular: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=1200&q=80", small: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=600&q=80" }, alt_description: "Goa Palms and Sunset" },
  ],
  shimla: [
    { id: "shm_1", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/ba/Landscape_of_Shimla_%2C_Himachal_Pradesh.jpg/1280px-Landscape_of_Shimla_%2C_Himachal_Pradesh.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/ba/Landscape_of_Shimla_%2C_Himachal_Pradesh.jpg/1280px-Landscape_of_Shimla_%2C_Himachal_Pradesh.jpg" }, alt_description: "Landscape of Shimla" },
    { id: "shm_2", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/The_Ridge_Shimla_5.jpg/1280px-The_Ridge_Shimla_5.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/25/The_Ridge_Shimla_5.jpg/1280px-The_Ridge_Shimla_5.jpg" }, alt_description: "The Ridge, Shimla" },
    { id: "shm_3", urls: { regular: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=1200&q=80", small: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=600&q=80" }, alt_description: "Shimla Himalayan Hills" },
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
    { id: "agr_2", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Taj_Mahal_%28Edited%29.jpeg/1280px-Taj_Mahal_%28Edited%29.jpeg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Taj_Mahal_%28Edited%29.jpeg/1280px-Taj_Mahal_%28Edited%29.jpeg" }, alt_description: "Taj Mahal" },
    { id: "agr_3", urls: { regular: "https://images.unsplash.com/photo-1548013146-72479768bada?w=1200&q=80", small: "https://images.unsplash.com/photo-1548013146-72479768bada?w=600&q=80" }, alt_description: "Agra Fort" },
  ],
  "taj mahal": [
    { id: "agr_1", urls: { regular: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=1200&q=80", small: "https://images.unsplash.com/photo-1564507592333-c60657eea523?w=600&q=80" }, alt_description: "Taj Mahal, Agra" },
    { id: "agr_2", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Taj_Mahal_%28Edited%29.jpeg/1280px-Taj_Mahal_%28Edited%29.jpeg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Taj_Mahal_%28Edited%29.jpeg/1280px-Taj_Mahal_%28Edited%29.jpeg" }, alt_description: "Taj Mahal" },
    { id: "agr_3", urls: { regular: "https://images.unsplash.com/photo-1548013146-72479768bada?w=1200&q=80", small: "https://images.unsplash.com/photo-1548013146-72479768bada?w=600&q=80" }, alt_description: "Agra Fort" },
  ],
  dubai: [
    { id: "dxb_1", urls: { regular: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=1200&q=80", small: "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=600&q=80" }, alt_description: "Burj Khalifa, Dubai" },
    { id: "dxb_2", urls: { regular: "https://images.unsplash.com/photo-1580674684081-7617fbf3d745?w=1200&q=80", small: "https://images.unsplash.com/photo-1580674684081-7617fbf3d745?w=600&q=80" }, alt_description: "Dubai Marina Skyline" },
    { id: "dxb_3", urls: { regular: "https://images.unsplash.com/photo-1526495124232-a04e1849168c?w=1200&q=80", small: "https://images.unsplash.com/photo-1526495124232-a04e1849168c?w=600&q=80" }, alt_description: "Palm Jumeirah, Dubai" },
  ],
  manali: [
    { id: "mnl_1", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/Manali_City.jpg/1280px-Manali_City.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/03/Manali_City.jpg/1280px-Manali_City.jpg" }, alt_description: "Manali Town Valley" },
    { id: "mnl_2", urls: { regular: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=1200&q=80", small: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?w=600&q=80" }, alt_description: "Snowy Manali Mountains" },
    { id: "mnl_3", urls: { regular: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?w=1200&q=80", small: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?w=600&q=80" }, alt_description: "Solang Valley Manali" },
  ],
  paris: [
    { id: "par_1", urls: { regular: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1200&q=80", small: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&q=80" }, alt_description: "Eiffel Tower, Paris" },
    { id: "par_2", urls: { regular: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=1200&q=80", small: "https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=600&q=80" }, alt_description: "Louvre Museum, Paris" },
    { id: "par_3", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Le_sacre_coeur.jpg/1280px-Le_sacre_coeur.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Le_sacre_coeur.jpg/1280px-Le_sacre_coeur.jpg" }, alt_description: "Sacré-Cœur, Paris" },
  ],
  tokyo: [
    { id: "tky_1", urls: { regular: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1200&q=80", small: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&q=80" }, alt_description: "Tokyo Tower & Skyline" },
    { id: "tky_2", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/Kabukicho_red_gate_and_colorful_neon_street_signs_at_night%2C_Shinjuku%2C_Tokyo%2C_Japan.jpg/1280px-Kabukicho_red_gate_and_colorful_neon_street_signs_at_night%2C_Shinjuku%2C_Tokyo%2C_Japan.jpg", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/Kabukicho_red_gate_and_colorful_neon_street_signs_at_night%2C_Shinjuku%2C_Tokyo%2C_Japan.jpg/1280px-Kabukicho_red_gate_and_colorful_neon_street_signs_at_night%2C_Shinjuku%2C_Tokyo%2C_Japan.jpg" }, alt_description: "Shinjuku Neon Lights" },
    { id: "tky_3", urls: { regular: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=1200&q=80", small: "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=600&q=80" }, alt_description: "Sensō-ji Temple Tokyo" },
  ],
  kyoto: [
    { id: "kyt_1", urls: { regular: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&q=80", small: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&q=80" }, alt_description: "Pagoda & Gardens, Kyoto" },
    { id: "kyt_2", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/c/c5/Kiyomizu_Dera_In_Autumn_%28245582905%29.jpeg", small: "https://upload.wikimedia.org/wikipedia/commons/c/c5/Kiyomizu_Dera_In_Autumn_%28245582905%29.jpeg" }, alt_description: "Kiyomizu-dera Kyoto" },
    { id: "kyt_3", urls: { regular: "https://images.unsplash.com/photo-1492571350019-22de08371fd3?w=1200&q=80", small: "https://images.unsplash.com/photo-1492571350019-22de08371fd3?w=600&q=80" }, alt_description: "Fushimi Inari Torii Gates" },
  ],
  bali: [
    { id: "bli_1", urls: { regular: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=1200&q=80", small: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600&q=80" }, alt_description: "Pura Lempuyang Temple, Bali" },
    { id: "bli_2", urls: { regular: "https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?w=1200&q=80", small: "https://images.unsplash.com/photo-1518548419970-58e3b4079ab2?w=600&q=80" }, alt_description: "Ubud Rice Terraces Bali" },
    { id: "bli_3", urls: { regular: "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=1200&q=80", small: "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=600&q=80" }, alt_description: "Nusa Penida Coast Bali" },
  ],
  "new york": [
    { id: "nyc_1", urls: { regular: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=1200&q=80", small: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=600&q=80" }, alt_description: "Manhattan & Brooklyn Bridge" },
    { id: "nyc_2", urls: { regular: "https://images.unsplash.com/photo-1534430480872-3498386e7856?w=1200&q=80", small: "https://images.unsplash.com/photo-1534430480872-3498386e7856?w=600&q=80" }, alt_description: "Times Square New York" },
    { id: "nyc_3", urls: { regular: "https://images.unsplash.com/photo-1485871981521-5b1017944941?w=1200&q=80", small: "https://images.unsplash.com/photo-1485871981521-5b1017944941?w=600&q=80" }, alt_description: "Statue of Liberty New York" },
  ],
  london: [
    { id: "ldn_1", urls: { regular: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1200&q=80", small: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&q=80" }, alt_description: "Big Ben & Thames London" },
    { id: "ldn_2", urls: { regular: "https://images.unsplash.com/photo-1520986606214-8b456906c813?w=1200&q=80", small: "https://images.unsplash.com/photo-1520986606214-8b456906c813?w=600&q=80" }, alt_description: "Tower Bridge London" },
    { id: "ldn_3", urls: { regular: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/London_Eye_-_tunliweb.no.JPG/1280px-London_Eye_-_tunliweb.no.JPG", small: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/London_Eye_-_tunliweb.no.JPG/1280px-London_Eye_-_tunliweb.no.JPG" }, alt_description: "London Eye" },
  ],
  rome: [
    { id: "rom_1", urls: { regular: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=1200&q=80", small: "https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&q=80" }, alt_description: "Colosseum, Rome" },
    { id: "rom_2", urls: { regular: "https://images.unsplash.com/photo-1531572753322-ad063cecc140?w=1200&q=80", small: "https://images.unsplash.com/photo-1531572753322-ad063cecc140?w=600&q=80" }, alt_description: "St. Peter's Basilica, Rome" },
  ],
  sydney: [
    { id: "syd_1", urls: { regular: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=1200&q=80", small: "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=600&q=80" }, alt_description: "Sydney Opera House" },
    { id: "syd_2", urls: { regular: "https://images.unsplash.com/photo-1523428096881-5bd79d04300f?w=1200&q=80", small: "https://images.unsplash.com/photo-1523428096881-5bd79d04300f?w=600&q=80" }, alt_description: "Sydney Harbour Bridge" },
  ],
  barcelona: [
    { id: "bcn_1", urls: { regular: "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=1200&q=80", small: "https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=600&q=80" }, alt_description: "Sagrada Familia, Barcelona" },
    { id: "bcn_2", urls: { regular: "https://images.unsplash.com/photo-1583422409516-2895a77efded?w=1200&q=80", small: "https://images.unsplash.com/photo-1583422409516-2895a77efded?w=600&q=80" }, alt_description: "Park Güell, Barcelona" },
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

async function fetchFromWikipedia(query: string, count: number = 3): Promise<PhotoItem[]> {
  const cleanQuery = query.split(",")[0].trim();
  const images: PhotoItem[] = [];

  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(cleanQuery)}&gsrlimit=12&prop=pageimages&pithumbsize=1200&format=json`;
    const res = await fetch(searchUrl, {
      headers: { "User-Agent": "PlannoraTravelApp/1.0 (contact@plannora.co.in)" },
      next: { revalidate: 86400 },
    });
    if (res.ok) {
      const data = await res.json();
      const pages = data?.query?.pages || {};
      const lowerQuery = cleanQuery.toLowerCase();

      for (const k of Object.keys(pages)) {
        const page = pages[k];
        const src = page?.thumbnail?.source;
        const title = page?.title || "";
        const lowerTitle = title.toLowerCase();

        // Skip non-photo formats and unrelated meta topics
        if (
          src &&
          !src.endsWith(".svg") &&
          !src.endsWith(".png") &&
          !lowerTitle.includes("list of") &&
          !lowerTitle.includes("disambiguation") &&
          !lowerTitle.includes("demographics") &&
          !lowerTitle.includes("geography of") &&
          !lowerTitle.includes("annexation") &&
          !lowerTitle.includes("fc") &&
          !lowerTitle.includes("hilton") &&
          !lowerTitle.includes("jackson")
        ) {
          if (!images.some((existing) => existing.urls.regular === src)) {
            images.push({
              id: `wiki_${k}`,
              urls: { regular: src, small: src },
              alt_description: `${title} - ${cleanQuery}`,
            });
          }
        }
        if (images.length >= count) break;
      }
    }
  } catch (e) {
    console.warn("Wikipedia fetch failed:", e);
  }

  return images;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("query") || "Travel";
  const format = searchParams.get("format");
  const countParam = parseInt(searchParams.get("count") || "1", 10);
  const count = Math.min(Math.max(countParam, 1), 6);

  const cleanKey = query.toLowerCase().split(",")[0].trim();
  const cacheKey = `${cleanKey}_${count}`;

  // Check curated mapping first
  const curated = CURATED_DESTINATION_MAP[cleanKey];

  if (format === "json") {
    if (GALLERY_CACHE[cacheKey]) {
      return NextResponse.json({ success: true, query, images: GALLERY_CACHE[cacheKey] });
    }

    if (curated && curated.length > 0) {
      GALLERY_CACHE[cacheKey] = curated.slice(0, count);
      return NextResponse.json({ success: true, query, images: GALLERY_CACHE[cacheKey] });
    }

    let images = await fetchFromUnsplash(query, count);
    if (images.length < count) {
      const wikiImages = await fetchFromWikipedia(query, count - images.length);
      images = [...images, ...wikiImages];
    }

    // Default fallback to curated Delhi/Paris if all fail
    if (images.length < count) {
      const fallbackPool = CURATED_DESTINATION_MAP.delhi;
      const remainingNeeded = count - images.length;
      for (let i = 0; i < remainingNeeded; i++) {
        images.push(fallbackPool[i % fallbackPool.length]);
      }
    }

    GALLERY_CACHE[cacheKey] = images;
    return NextResponse.json({ success: true, query, images });
  }

  // Single Image Redirect mode (used by img src="/api/images?query=...")
  if (SINGLE_CACHE[cleanKey]) {
    return NextResponse.redirect(SINGLE_CACHE[cleanKey]);
  }

  let finalUrl = curated?.[0]?.urls?.regular;

  if (!finalUrl) {
    const unsplashRes = await fetchFromUnsplash(query, 1);
    if (unsplashRes.length > 0) {
      finalUrl = unsplashRes[0].urls.regular;
    }
  }

  if (!finalUrl) {
    const wikiRes = await fetchFromWikipedia(query, 1);
    if (wikiRes.length > 0) {
      finalUrl = wikiRes[0].urls.regular;
    }
  }

  if (!finalUrl) {
    finalUrl = CURATED_DESTINATION_MAP.delhi[0].urls.regular;
  }

  SINGLE_CACHE[cleanKey] = finalUrl;
  return NextResponse.redirect(finalUrl);
}

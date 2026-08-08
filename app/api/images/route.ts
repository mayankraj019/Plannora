import { NextRequest, NextResponse } from "next/server";

// In-memory cache to store resolved image URLs across requests
const SINGLE_CACHE: Record<string, string> = {};
const GALLERY_CACHE: Record<string, Array<{ id: string; urls: { regular: string; small: string }; alt_description: string }>> = {};

// Default high-res fallback images for general travel fallback
const DEFAULT_FALLBACK_IMAGES = [
  {
    id: "fb_1",
    urls: {
      regular: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1200&q=80",
      small: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=600&q=80",
    },
    alt_description: "Scenic Travel Destination",
  },
  {
    id: "fb_2",
    urls: {
      regular: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1200&q=80",
      small: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=600&q=80",
    },
    alt_description: "Historic Landmark",
  },
  {
    id: "fb_3",
    urls: {
      regular: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&q=80",
      small: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=600&q=80",
    },
    alt_description: "Beautiful Landscape",
  },
];

async function fetchFromUnsplash(query: string, count: number = 3) {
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
    console.warn("Unsplash API fetch failed, switching to Wikipedia provider:", e);
  }
  return [];
}

async function fetchFromWikipedia(query: string, count: number = 3) {
  const cleanQuery = query.split(",")[0].trim();
  const images: Array<{ id: string; urls: { regular: string; small: string }; alt_description: string }> = [];
  
  // Method A: Direct page title image lookup
  try {
    const titleUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(cleanQuery)}&prop=pageimages&pithumbsize=1200&format=json`;
    const res = await fetch(titleUrl, {
      headers: { "User-Agent": "PlannoraTravelApp/1.0 (https://plannora.co.in)" },
      next: { revalidate: 86400 },
    });
    if (res.ok) {
      const data = await res.json();
      const pages = data?.query?.pages;
      if (pages) {
        const pId = Object.keys(pages)[0];
        const src = pages[pId]?.thumbnail?.source;
        if (src && !src.endsWith(".svg") && !src.endsWith(".png")) {
          images.push({
            id: `wiki_main_${pId}`,
            urls: { regular: src, small: src },
            alt_description: `${cleanQuery} - ${pages[pId]?.title || "Landmark"}`,
          });
        }
      }
    }
  } catch (e) {
    console.warn("Wikipedia Title search failed:", e);
  }

  // Method B: Generator Search for related destination images
  if (images.length < count) {
    try {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(cleanQuery + " tourism landmark")}&gsrlimit=10&prop=pageimages&pithumbsize=1200&format=json`;
      const res = await fetch(searchUrl, {
        headers: { "User-Agent": "PlannoraTravelApp/1.0 (https://plannora.co.in)" },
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

          // Filter out meta pages or generic pages like "Landmark"
          if (
            src &&
            !src.endsWith(".svg") &&
            !src.endsWith(".png") &&
            !lowerTitle.includes("list of") &&
            !lowerTitle.includes("tourism in") &&
            lowerTitle !== "landmark"
          ) {
            if (!images.some((existing) => existing.urls.regular === src)) {
              images.push({
                id: `wiki_gen_${k}`,
                urls: { regular: src, small: src },
                alt_description: `${title} in ${cleanQuery}`,
              });
            }
          }
          if (images.length >= count) break;
        }
      }
    } catch (e) {
      console.warn("Wikipedia Generator search failed:", e);
    }
  }

  return images;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("query") || "Travel";
  const format = searchParams.get("format");
  const countParam = parseInt(searchParams.get("count") || "1", 10);
  const count = Math.min(Math.max(countParam, 1), 6);

  const cacheKey = `${query.toLowerCase().trim()}_${count}`;

  // If format=json, return JSON response (used by DestinationGallery)
  if (format === "json") {
    if (GALLERY_CACHE[cacheKey]) {
      return NextResponse.json({ success: true, query, images: GALLERY_CACHE[cacheKey] });
    }

    // Try Unsplash -> Wikipedia -> Fallback Pool
    let images = await fetchFromUnsplash(query, count);
    if (images.length < count) {
      const wikiImages = await fetchFromWikipedia(query, count - images.length);
      images = [...images, ...wikiImages];
    }
    if (images.length < count) {
      const remainingNeeded = count - images.length;
      for (let i = 0; i < remainingNeeded; i++) {
        images.push(DEFAULT_FALLBACK_IMAGES[i % DEFAULT_FALLBACK_IMAGES.length]);
      }
    }

    GALLERY_CACHE[cacheKey] = images;
    return NextResponse.json({ success: true, query, images });
  }

  // Single Image Redirect mode (used by img src="/api/images?query=...")
  const singleKey = query.toLowerCase().trim();
  if (SINGLE_CACHE[singleKey]) {
    return NextResponse.redirect(SINGLE_CACHE[singleKey]);
  }

  let images = await fetchFromUnsplash(query, 1);
  if (images.length === 0) {
    images = await fetchFromWikipedia(query, 1);
  }

  const finalUrl = images[0]?.urls?.regular || DEFAULT_FALLBACK_IMAGES[0].urls.regular;
  SINGLE_CACHE[singleKey] = finalUrl;

  return NextResponse.redirect(finalUrl);
}

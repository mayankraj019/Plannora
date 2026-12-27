"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Maximize2 } from "lucide-react";
import { useState, useEffect } from "react";

interface GalleryPhoto {
  id: string;
  urls: {
    regular: string;
    small: string;
  };
  alt_description: string;
}

const FALLBACK_POOLS = [
  "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=800&q=80",
  "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800&q=80",
  "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=800&q=80",
];

export default function DestinationGallery({ destination }: { destination: string }) {
  const [images, setImages] = useState<GalleryPhoto[]>([]);
  const [selectedImage, setSelectedImage] = useState<GalleryPhoto | null>(null);
  const [failedCounts, setFailedCounts] = useState<Record<number, number>>({});

  useEffect(() => {
    let isCancelled = false;
    const fetchImages = async () => {
      try {
        const destName = destination ? destination.split(",")[0].trim() : "Travel";
        const response = await fetch(
          `/api/images?query=${encodeURIComponent(destName)}&format=json&count=3`,
          { cache: "no-store" }
        );
        const data = await response.json();
        if (!isCancelled && data.success && Array.isArray(data.images) && data.images.length > 0) {
          setImages(data.images);
        }
      } catch (error) {
        console.error("Error fetching destination gallery images:", error);
      }
    };

    fetchImages();
    return () => {
      isCancelled = true;
    };
  }, [destination]);

  useEffect(() => {
    if (!selectedImage) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedImage(null);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [selectedImage]);

  const handleImageError = (idx: number) => {
    setFailedCounts((prev) => ({ ...prev, [idx]: (prev[idx] || 0) + 1 }));
  };

  const getImageSrc = (idx: number): string | null => {
    const attempts = failedCounts[idx] || 0;
    const img = images[idx];

    if (attempts === 0 && img?.urls) {
      return img.urls.regular || img.urls.small;
    }
    if (attempts === 1) {
      return FALLBACK_POOLS[idx % FALLBACK_POOLS.length];
    }
    if (attempts === 2) {
      return FALLBACK_POOLS[(idx + 1) % FALLBACK_POOLS.length];
    }
    return null;
  };

  const renderImage = (idx: number) => {
    const img = images[idx];
    const span = idx === 0 ? "col-span-2 row-span-2" : "col-span-1 row-span-1";
    const src = getImageSrc(idx);

    if (!src) {
      return (
        <div
          key={idx}
          className={`relative overflow-hidden ${span} bg-gradient-to-br from-[#0b0b0c] via-[#121215] to-[#1a1a1f] border border-white/10 flex flex-col items-center justify-center p-4 text-center`}
        >
          <div className="w-10 h-10 rounded-full bg-[#FF8C42]/12 flex items-center justify-center mb-2 text-[#FF8C42]">
            <Maximize2 className="w-5 h-5 opacity-75" aria-hidden="true" />
          </div>
          <span className="text-xs font-semibold text-[#ebe1d7]/80 capitalize truncate max-w-full">
            {img?.alt_description || destination || "Destination"}
          </span>
        </div>
      );
    }

    return (
      <motion.button
        key={idx}
        type="button"
        layoutId={`img-${idx}`}
        aria-label={`View larger photo of ${img?.alt_description || destination}`}
        onClick={() =>
          setSelectedImage({
            id: img?.id || `fallback_${idx}`,
            urls: { regular: src, small: src },
            alt_description: img?.alt_description || destination,
          })
        }
        className={`relative overflow-hidden group ${span} bg-[#121215] cursor-zoom-in text-left`}
      >
        <motion.img
          whileHover={{ scale: 1.05 }}
          transition={{ duration: 0.4 }}
          src={src}
          alt={img?.alt_description || destination}
          referrerPolicy="no-referrer"
          onError={() => handleImageError(idx)}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Maximize2 className="w-6 h-6 text-white drop-shadow-lg" aria-hidden="true" />
        </div>
      </motion.button>
    );
  };

  return (
    <>
      <div className="grid grid-cols-3 grid-rows-2 gap-2 h-64 sm:h-80 w-full rounded-3xl overflow-hidden border border-white/12 shadow-2xl bg-[#121215]">
        {[0, 1, 2].map((i) => renderImage(i))}
      </div>

      <AnimatePresence>
        {selectedImage && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={selectedImage.alt_description || destination}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[var(--z-modal,120)] flex items-center justify-center p-4 sm:p-12 bg-[#0b0b0c]/92 backdrop-blur-md"
            onClick={() => setSelectedImage(null)}
          >
            <motion.button
              type="button"
              aria-label="Close photo lightbox"
              className="absolute top-6 right-6 min-h-11 min-w-11 inline-flex items-center justify-center bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors cursor-pointer"
              onClick={() => setSelectedImage(null)}
            >
              <X className="w-6 h-6" aria-hidden="true" />
            </motion.button>

            <motion.div
              layoutId={`img-${images.findIndex((i) => i.id === selectedImage.id)}`}
              className="relative max-w-5xl w-full max-h-full rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-[#121215]"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={selectedImage.urls.regular}
                alt={selectedImage.alt_description}
                referrerPolicy="no-referrer"
                className="w-full h-full max-h-[82vh] object-contain"
              />
              <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-[#0b0b0c]/90 to-transparent">
                <p className="text-[#f4f2ee] text-lg font-semibold">
                  {selectedImage.alt_description || destination}
                </p>
                <p className="text-[#FF8C42] text-xs font-mono uppercase tracking-widest mt-1">
                  {destination} Photo
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

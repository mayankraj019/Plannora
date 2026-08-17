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
  const [isLoading, setIsLoading] = useState(true);
  const [failedCounts, setFailedCounts] = useState<Record<number, number>>({});

  useEffect(() => {
    let isCancelled = false;
    const fetchImages = async () => {
      setIsLoading(true);
      try {
        const destName = destination ? destination.split(',')[0].trim() : "Travel";
        const response = await fetch(`/api/images?query=${encodeURIComponent(destName)}&format=json&count=3`, { cache: "no-store" });
        const data = await response.json();
        if (!isCancelled && data.success && Array.isArray(data.images) && data.images.length > 0) {
          setImages(data.images);
        }
      } catch (error) {
        console.error("Error fetching destination gallery images:", error);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    };

    fetchImages();
    return () => { isCancelled = true; };
  }, [destination]);

  const handleImageError = (idx: number) => {
    setFailedCounts(prev => ({ ...prev, [idx]: (prev[idx] || 0) + 1 }));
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
    return null; // Remote image failed all attempts, show stylized placeholder card
  };

  const renderImage = (idx: number) => {
    const img = images[idx];
    const span = idx === 0 ? "col-span-2 row-span-2" : "col-span-1 row-span-1";
    const src = getImageSrc(idx);

    if (!src) {
      return (
        <div
          key={idx}
          className={`relative overflow-hidden ${span} bg-gradient-to-br from-midnight via-[#10192D] to-midnight/80 border border-amber/10 flex flex-col items-center justify-center p-4 text-center`}
        >
          <div className="w-10 h-10 rounded-full bg-amber/10 flex items-center justify-center mb-2 text-amber shadow-lg">
            <Maximize2 className="w-5 h-5 opacity-70" />
          </div>
          <span className="text-xs font-display font-semibold text-ivory/80 capitalize truncate max-w-full">
            {img?.alt_description || destination || "Destination"}
          </span>
        </div>
      );
    }

    return (
      <motion.div
        key={idx}
        layoutId={`img-${idx}`}
        onClick={() => setSelectedImage({
          id: img?.id || `fallback_${idx}`,
          urls: { regular: src, small: src },
          alt_description: img?.alt_description || destination
        })}
        className={`relative overflow-hidden group ${span} bg-ivory/5 cursor-zoom-in`}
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
        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
          <Maximize2 className="w-6 h-6 text-white drop-shadow-lg" />
        </div>
      </motion.div>
    );
  };

  return (
    <>
      <div className="grid grid-cols-3 grid-rows-2 gap-2 h-64 sm:h-80 w-full rounded-3xl overflow-hidden border border-amber/10 shadow-2xl bg-midnight/20">
        {[0, 1, 2].map(i => renderImage(i))}
      </div>

      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-12 bg-midnight/90 backdrop-blur-md"
            onClick={() => setSelectedImage(null)}
          >
            <motion.button
              className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors"
              onClick={() => setSelectedImage(null)}
            >
              <X className="w-6 h-6" />
            </motion.button>

            <motion.div
              layoutId={`img-${images.findIndex(i => i.id === selectedImage.id)}`}
              className="relative max-w-5xl w-full max-h-full rounded-2xl overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={selectedImage.urls.regular}
                alt={selectedImage.alt_description}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
              <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
                <p className="text-white font-display text-lg font-semibold">
                  {selectedImage.alt_description || destination}
                </p>
                <p className="text-white/60 text-xs uppercase tracking-widest mt-1">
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

"use client";

import { useToastStore, ToastMessage } from "@/store/toastStore";
import { AnimatePresence, motion } from "framer-motion";
import { X, CheckCircle2, AlertTriangle, Info } from "lucide-react";

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  return (
    <div className="fixed top-6 right-4 sm:right-6 z-[var(--z-toast,150)] flex flex-col gap-3 w-[calc(100vw-2rem)] sm:w-full max-w-sm pointer-events-none print:hidden">
      <AnimatePresence>
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onClose={() => removeToast(toast.id)} />
        ))}
      </AnimatePresence>
    </div>
  );
}

function ToastItem({ toast, onClose }: { toast: ToastMessage; onClose: () => void }) {
  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-[#2AB39A] shrink-0" aria-hidden="true" />,
    error: <AlertTriangle className="w-5 h-5 text-[#D1495B] shrink-0" aria-hidden="true" />,
    info: <Info className="w-5 h-5 text-[#FF8C42] shrink-0" aria-hidden="true" />,
  };

  const borders = {
    success: "border-[#2AB39A]/35 shadow-lg",
    error: "border-[#D1495B]/35 shadow-lg",
    info: "border-[#FF8C42]/35 shadow-lg",
  };

  return (
    <motion.div
      role="status"
      aria-live="polite"
      initial={{ opacity: 0, y: -16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.2 } }}
      className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl bg-[#121215]/95 backdrop-blur-xl border ${borders[toast.type]} relative overflow-hidden`}
    >
      <motion.div
        initial={{ width: "100%" }}
        animate={{ width: "0%" }}
        transition={{ duration: (toast.duration ?? 4000) / 1000, ease: "linear" }}
        className={`absolute bottom-0 left-0 h-[2px] ${
          toast.type === "success"
            ? "bg-[#2AB39A]"
            : toast.type === "error"
              ? "bg-[#D1495B]"
              : "bg-[#FF8C42]"
        }`}
      />

      <div className="mt-0.5">{icons[toast.type]}</div>
      <div className="flex-1 flex flex-col gap-0.5 pr-2">
        {toast.title && (
          <h4 className="text-sm font-semibold text-[#f4f2ee] tracking-tight">{toast.title}</h4>
        )}
        <p className="text-xs text-[#ebe1d7]/85 leading-relaxed font-body">{toast.message}</p>
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onClose}
        className="text-[#ebe1d7]/50 hover:text-white transition-colors p-1 rounded-lg hover:bg-white/10 cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </motion.div>
  );
}

"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plane, X, Send, User, Mic, MicOff, Volume2 } from "lucide-react";
import { usePlannerStore } from "@/store/plannerStore";
import { usePathname } from "next/navigation";
import { toast } from "@/store/toastStore";

interface Message {
  role: "user" | "model";
  text: string;
}

export default function NoraChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "model",
      text: "Hi there! I'm Nora, your personal travel assistant. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const { currentItinerary, language } = usePlannerStore();
  const pathname = usePathname();

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isLoading]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const SpeechRecognition =
        (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = true;
        recognitionRef.current.interimResults = true;
        recognitionRef.current.lang = navigator.language || "en-US";

        recognitionRef.current.onresult = (event: any) => {
          let finalTranscript = "";
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript;
            }
          }
          if (finalTranscript) {
            setInput((prev) => prev + (prev ? " " : "") + finalTranscript);
          }
        };

        recognitionRef.current.onerror = (event: any) => {
          console.error("Speech recognition error:", event.error);
          setIsListening(false);
          if (event.error === "not-allowed") {
            toast.error("Microphone permission denied. Allow Microphone access in browser settings.");
          } else if (event.error !== "no-speech") {
            toast.error("Voice Error: " + event.error);
          }
        };

        recognitionRef.current.onend = () => {
          if (isListening) recognitionRef.current.start();
        };
      }
    }
  }, [isListening]);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      toast.error(
        "Voice recognition is not supported in this browser. Please use Chrome, Edge, or Safari."
      );
      return;
    }

    if (isListening) {
      setIsListening(false);
      recognitionRef.current.stop();
    } else {
      try {
        setIsListening(true);
        recognitionRef.current.start();
      } catch (err) {
        console.error("Failed to start recognition:", err);
        setIsListening(false);
      }
    }
  };

  const speakText = (text: string) => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.1;

      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find(
        (v) => v.name.includes("Female") || v.name.includes("Google US English")
      );
      if (femaleVoice) utterance.voice = femaleVoice;

      window.speechSynthesis.speak(utterance);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userText = input.trim();
    setInput("");

    const newMessages: Message[] = [...messages, { role: "user", text: userText }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      let tripContext = null;
      if (currentItinerary) {
        tripContext = {
          destination: currentItinerary.user_destination,
          days: currentItinerary.user_duration,
          companions: currentItinerary.user_companions,
          tripTypes: currentItinerary.user_tripTypes,
          budget: currentItinerary.user_budget,
        };
      }

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
          tripContext,
          language,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setMessages([...newMessages, { role: "model", text: data.message }]);
      } else {
        setMessages([
          ...newMessages,
          { role: "model", text: "Oops, I encountered a glitch. Could you try asking that again?" },
        ]);
      }
    } catch (error) {
      console.error(error);
      setMessages([
        ...newMessages,
        { role: "model", text: "I seem to have lost connection. Please try again later!" },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (pathname?.startsWith("/auth")) {
    return null;
  }

  return (
    <div className="fixed bottom-5 md:bottom-8 right-4 md:right-6 z-[var(--z-floating,90)] font-body print:hidden">
      <AnimatePresence>
        {isOpen && (
          <motion.section
            aria-label="Nora AI Travel Assistant"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-20 right-0 w-[calc(100vw-2rem)] sm:w-[400px] h-[540px] max-h-[78vh] flex flex-col bg-[#0b0b0c]/95 backdrop-blur-xl border border-[#FF8C42]/30 shadow-2xl rounded-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 bg-[#121215]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#FF8C42] flex items-center justify-center relative shrink-0">
                  <Plane className="w-4 h-4 text-[#0b0b0c] -rotate-45" aria-hidden="true" />
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#2AB39A] rounded-full border-2 border-[#121215]"
                  />
                </div>
                <div>
                  <h2 className="font-semibold text-[#f4f2ee] text-sm leading-tight">Nora</h2>
                  <p className="text-[10px] text-[#FF8C42] font-mono uppercase tracking-wider">
                    AI Voice Assistant
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Nora assistant"
                onClick={() => setIsOpen(false)}
                className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg text-[#ebe1d7]/60 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 scrollbar-none">
              {messages.map((msg, idx) => (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={idx}
                  className={`flex gap-2.5 ${msg.role === "user" ? "flex-row-reverse" : "flex-row"}`}
                >
                  <div
                    className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                      msg.role === "user"
                        ? "bg-[#FF8C42]/20 text-[#FF8C42]"
                        : "bg-white/10 text-[#ebe1d7]"
                    }`}
                    aria-hidden="true"
                  >
                    {msg.role === "user" ? (
                      <User className="w-3.5 h-3.5" />
                    ) : (
                      <Plane className="w-3.5 h-3.5 -rotate-45" />
                    )}
                  </div>
                  <div
                    className={`relative group max-w-[78%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                      msg.role === "user"
                        ? "bg-[#FF8C42] text-[#0b0b0c] font-medium rounded-tr-sm"
                        : "bg-[#121215] text-[#ebe1d7] border border-white/10 rounded-tl-sm"
                    }`}
                  >
                    <p>{msg.text}</p>
                    {msg.role === "model" && (
                      <button
                        type="button"
                        onClick={() => speakText(msg.text)}
                        aria-label="Read Nora reply aloud"
                        className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#ebe1d7]/55 hover:text-[#FF8C42] transition-colors cursor-pointer sm:opacity-75 sm:group-hover:opacity-100"
                        title="Read aloud"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Listen</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}

              {isLoading && (
                <div className="flex gap-2.5 flex-row" role="status" aria-label="Nora is typing">
                  <div className="shrink-0 w-7 h-7 rounded-full bg-[#FF8C42]/20 text-[#FF8C42] flex items-center justify-center">
                    <Plane className="w-3.5 h-3.5 -rotate-45" aria-hidden="true" />
                  </div>
                  <div className="bg-[#121215] border border-white/10 px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 bg-[#FF8C42] rounded-full animate-bounce" />
                    <span
                      className="w-1.5 h-1.5 bg-[#D9A74A] rounded-full animate-bounce"
                      style={{ animationDelay: "0.18s" }}
                    />
                    <span
                      className="w-1.5 h-1.5 bg-[#ebe1d7]/70 rounded-full animate-bounce"
                      style={{ animationDelay: "0.36s" }}
                    />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Bar */}
            <div className="p-3 border-t border-white/10 bg-[#121215]">
              <div className="relative flex items-center gap-2">
                <div className="relative flex-1">
                  <label htmlFor="nora-chat-input" className="sr-only">
                    Ask Nora a travel question
                  </label>
                  <input
                    id="nora-chat-input"
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={isListening ? "Listening..." : "Ask Nora anything..."}
                    className={`w-full h-11 bg-[#0b0b0c] border rounded-full pl-4 pr-12 text-sm text-[#ebe1d7] placeholder:text-[#ebe1d7]/40 focus-visible:outline-none focus-visible:border-[#FF8C42] transition-colors ${
                      isListening ? "border-[#FF8C42]" : "border-white/15"
                    }`}
                  />
                  <button
                    type="button"
                    aria-label="Send message to Nora"
                    onClick={handleSend}
                    disabled={!input.trim() || isLoading}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center bg-[#FF8C42] text-[#0b0b0c] rounded-full hover:bg-[#e57c38] transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  aria-label={isListening ? "Stop voice input" : "Start voice input"}
                  aria-pressed={isListening}
                  onClick={toggleListening}
                  className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-full transition-all cursor-pointer ${
                    isListening
                      ? "bg-[#D1495B] text-white"
                      : "bg-[#0b0b0c] border border-white/15 text-[#ebe1d7]/75 hover:border-[#FF8C42]/50 hover:text-white"
                  }`}
                  title={isListening ? "Stop listening" : "Speak to Nora"}
                >
                  {isListening ? (
                    <MicOff className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Mic className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Launcher Toggle Button */}
      <motion.button
        type="button"
        aria-label={isOpen ? "Close Nora assistant" : "Open Nora AI assistant"}
        aria-expanded={isOpen}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className="w-14 h-14 bg-[#FF8C42] hover:bg-[#e57c38] rounded-full flex items-center justify-center shadow-lg relative cursor-pointer transition-colors"
      >
        <AnimatePresence mode="wait">
          {isOpen ? (
            <motion.div
              key="close"
              initial={{ opacity: 0, rotate: -90 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={{ opacity: 0, rotate: 90 }}
            >
              <X className="w-6 h-6 text-white" aria-hidden="true" />
            </motion.div>
          ) : (
            <motion.div
              key="plane"
              initial={{ opacity: 0, rotate: 90 }}
              animate={{ opacity: 1, rotate: 0 }}
              exit={{ opacity: 0, rotate: -90 }}
              className="relative"
            >
              <Plane className="w-7 h-7 text-white -rotate-45" aria-hidden="true" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}

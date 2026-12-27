"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Eye, EyeOff, Mail, Lock, Check, X, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSignUp } from "@clerk/nextjs/legacy";
import { toast } from "@/store/toastStore";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const { isLoaded, signUp } = useSignUp();
  const router = useRouter();

  // Password Requirement Checks
  const requirements = useMemo(() => {
    return [
      { id: "length", label: "At least 8 characters", valid: password.length >= 8 },
      { id: "uppercase", label: "One uppercase letter (A-Z)", valid: /[A-Z]/.test(password) },
      { id: "lowercase", label: "One lowercase letter (a-z)", valid: /[a-z]/.test(password) },
      { id: "number", label: "One number (0-9)", valid: /[0-9]/.test(password) },
      { id: "special", label: "One special character (!@#$ etc.)", valid: /[^A-Za-z0-9]/.test(password) },
    ];
  }, [password]);

  // Compute overall score (0 to 5)
  const strengthScore = useMemo(() => {
    return requirements.filter((req) => req.valid).length;
  }, [requirements]);

  const strengthColor = useMemo(() => {
    if (strengthScore <= 2) return "bg-[#D1495B]"; // Solid rose
    if (strengthScore <= 4) return "bg-[#D9A74A]"; // Solid warm gold
    return "bg-[#2AB39A]"; // Solid matte teal
  }, [strengthScore]);

  const strengthLabel = useMemo(() => {
    if (password.length === 0) return "";
    if (strengthScore <= 2) return "Weak";
    if (strengthScore <= 4) return "Medium";
    return "Strong";
  }, [password, strengthScore]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoaded) return;
    setLoading(true);
    setError(null);

    // Validate email & password strength
    if (strengthScore < 5) {
      toast.error("Please meet all password requirements before continuing.");
      setLoading(false);
      return;
    }

    try {
      // Create user account on Clerk (not yet active)
      await signUp.create({
        emailAddress: email,
        password,
      });

      // Send verification code
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });

      toast.success("Account created! Verification code sent to your email.");
      
      // Redirect directly to the OTP verification screen
      router.push(`/auth/verify-email?email=${encodeURIComponent(email)}`);
    } catch (err: any) {
      console.error(err);
      const errMsg = err.errors?.[0]?.longMessage || err.message || "Failed to sign up.";
      setError(errMsg);
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#0b0b0c] text-[#ebe1d7] flex flex-col items-center justify-center font-body relative overflow-y-auto py-10 px-4 md:px-6">
      {/* Grid Pattern */}
      <div className="grid-bg absolute inset-0 z-0 pointer-events-none opacity-25" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md plannora-glass border border-white/10 shadow-2xl rounded-2xl md:rounded-3xl p-5 sm:p-6 md:p-8 lg:p-10 relative z-10"
      >
        {/* Brand Logo & Name */}
        <div className="flex justify-center mb-6">
          <Link href="/">
            <motion.div
              className="flex items-center gap-3 cursor-pointer"
              whileHover={{ scale: 1.03 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
            >
              <div className="w-12 h-12 rounded-xl overflow-hidden bg-white/5 border border-white/15 p-1.5 shadow-xl">
                <img src="/plannora-logo.png" alt="Plannora Logo" className="w-full h-full object-contain" />
              </div>
              <span className="font-display font-bold text-2xl tracking-tight text-white">
                Plan<span style={{ color: "#FF8C42" }}>nora</span>
              </span>
            </motion.div>
          </Link>
        </div>

        {/* Heading */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-display font-semibold text-white tracking-tight mb-2">Create Account</h1>
          <p className="text-sm text-[#ebe1d7]/65 font-body">Start planning your dream itineraries today.</p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-[#D1495B]/10 border border-[#D1495B]/25 flex items-center gap-3 text-[#D1495B] text-sm">
            <X className="w-5 h-5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {/* Signup Form */}
        <form onSubmit={handleSignup} className="flex flex-col gap-5">
          {/* Email Address */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#ebe1d7]/65 ml-1">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#ebe1d7]/45" aria-hidden="true" />
              <Input
                type="email"
                placeholder="hello@traveler.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-12 pl-11 bg-[#0b0b0c]/70 border-white/10 focus-visible:ring-1 focus-visible:ring-[#FF8C42] focus-visible:border-[#FF8C42] rounded-xl"
              />
            </div>
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[#ebe1d7]/65 ml-1">Password</label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#ebe1d7]/45" aria-hidden="true" />
              <Input
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-12 pl-11 pr-11 bg-[#0b0b0c]/70 border-white/10 focus-visible:ring-1 focus-visible:ring-[#FF8C42] focus-visible:border-[#FF8C42] rounded-xl"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-[#ebe1d7]/50 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Password Strength Indicator */}
          {password.length > 0 && (
            <div className="flex flex-col gap-3 mt-1 bg-white/5 border border-white/5 p-4 rounded-2xl">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[#ebe1d7]/65 font-semibold uppercase tracking-wider">Password Strength</span>
                <span className={`font-bold uppercase tracking-wider ${
                  strengthScore <= 2
                    ? "text-[#D1495B]"
                    : strengthScore <= 4
                    ? "text-[#D9A74A]"
                    : "text-[#2AB39A]"
                }`}>{strengthLabel}</span>
              </div>

              {/* Progress Bar Grid */}
              <div className="grid grid-cols-5 gap-1.5">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className={`h-1 rounded-full transition-all duration-300 ${
                      i < strengthScore ? strengthColor : "bg-white/10"
                    }`}
                  />
                ))}
              </div>

              {/* Specific requirements checklist */}
              <div className="flex flex-col gap-1.5 mt-1">
                {requirements.map((req) => (
                  <div key={req.id} className="flex items-center gap-2.5 text-xs text-[#ebe1d7]/80">
                    <div className={`w-4 h-4 rounded-full flex items-center justify-center border ${
                      req.valid 
                        ? "bg-[#2AB39A]/15 border-[#2AB39A]/40 text-[#2AB39A]" 
                        : "bg-white/5 border-white/10 text-[#ebe1d7]/35"
                    }`}>
                      {req.valid ? <Check className="w-2.5 h-2.5" /> : <div className="w-1 h-1 rounded-full bg-[#ebe1d7]/35" />}
                    </div>
                    <span className={req.valid ? "text-[#ebe1d7]/50 line-through" : "text-[#ebe1d7]/80"}>
                      {req.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* CAPTCHA placeholder for Clerk Bot Sign-up Protection */}
          <div id="clerk-captcha" />

          {/* Sign Up Button */}
          <Button
            type="submit"
            disabled={loading}
            className="w-full mt-4 h-12 bg-[#FF8C42] hover:bg-[#e57c38] text-[#0b0b0c] font-semibold text-base rounded-xl relative overflow-hidden transition-colors"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Creating Account...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-1.5">
                Create Account <ArrowRight className="w-4 h-4" />
              </span>
            )}
          </Button>
        </form>

        {/* Link to Login */}
        <p className="text-center mt-8 text-sm text-[#ebe1d7]/55 font-body">
          Already have an account?{" "}
          <Link href="/auth/login" className="text-[#FF8C42] font-semibold hover:text-[#FF8C42]/80 hover:underline transition-colors">
            Log in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}

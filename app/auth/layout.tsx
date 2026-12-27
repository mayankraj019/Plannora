import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <div className="min-h-screen bg-[#0b0b0c] text-[#ebe1d7] flex flex-col items-center justify-center p-6 text-center font-body">
        <div className="w-full max-w-md bg-[#121215] border border-white/10 p-8 rounded-3xl shadow-2xl">
          <h2 className="text-xl font-display font-semibold text-white mb-3">Sign In Required</h2>
          <p className="text-sm text-[#ebe1d7]/65 mb-6 leading-relaxed">
            You must sign in or create an account to plan a trip. Add your <code className="text-[#FF8C42]">NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and <code className="text-[#FF8C42]">CLERK_SECRET_KEY</code> to <code className="text-[#FF8C42]">.env</code> to enable login and signup.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 bg-[#FF8C42] hover:bg-[#e57c38] text-[#0b0b0c] font-semibold text-sm rounded-xl transition-colors"
          >
            Back to Plannora
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

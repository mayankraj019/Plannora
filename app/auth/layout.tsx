import Link from "next/link";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    return (
      <div className="min-h-screen bg-[#050A18] text-[#E8F0FF] flex flex-col items-center justify-center p-6 text-center font-body">
        <div className="w-full max-w-md bg-white/5 border border-cyan-500/20 p-8 rounded-3xl backdrop-blur-md">
          <h2 className="text-xl font-display font-semibold text-white mb-3">Authentication Not Configured</h2>
          <p className="text-sm text-[#E8F0FF]/60 mb-6 leading-relaxed">
            Clerk keys are not configured in your environment, so login is disabled locally. You can continue using Plannora directly without signing in.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center px-5 py-2.5 bg-gradient-to-r from-[#00F5D4] to-[#00F5FF] text-[#050A18] font-semibold text-sm rounded-xl transition-all hover:opacity-90"
          >
            Back to Plannora
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

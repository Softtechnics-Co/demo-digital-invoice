import { Suspense } from "react";
import LoginForm from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <div className="min-h-screen flex font-sans bg-[#F5F7FB]">
      {/* Brand panel */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col justify-between p-12 text-white bg-gradient-to-br from-blue-600 via-indigo-600 to-indigo-800">
        <div
          className="absolute inset-0 opacity-15"
          style={{
            backgroundImage: "radial-gradient(circle at 20% 20%, white 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-blue-400/20 blur-2xl" />

        <div className="relative">
          <h1 className="text-3xl font-semibold leading-tight">Digital Invoicing Software</h1>
        </div>

        <div className="relative space-y-6">
          <h2 className="text-2xl font-semibold leading-snug max-w-sm">
            Invoicing, inventory &amp; FBR digital invoicing — all in one place.
          </h2>
          <div className="flex gap-2.5">
            <span className="h-2.5 w-6 rounded-full bg-white" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/40" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/40" />
          </div>
        </div>

        <p className="relative text-xs text-white/70">© {new Date().getFullYear()} Created by Soft Technix</p>
      </div>

      {/* Form panel */}
      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <p className="lg:hidden text-xs tracking-wide text-indigo-600 font-semibold text-center">Digital Invoicing Software</p>
          <h1 className="text-2xl font-bold text-center mt-1 mb-1 text-slate-900">Welcome back</h1>
          {/* <p className="text-sm text-slate-500 text-center mb-6 font-bold">AKBANI TEXTILE TRADING CO.</p> */}
          
          <Suspense fallback={null}>

            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

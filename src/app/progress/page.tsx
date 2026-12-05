import Link from "next/link";
import { ArrowLeft, Calendar, Home } from "lucide-react";
import { ProgressDashboard } from "@/components/progress/ProgressDashboard";

export default function ProgressPage() {
  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/tracker"
            className="p-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Kembali ke Pelacak Latihan"
            title="Kembali ke Pelacak Latihan"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-metric text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-white">
              Progres &amp; Analitik
            </h1>
            <p className="text-xs text-zinc-400">
              Tren kekuatan, streak mingguan, laporan bulanan, dan ukuran tubuh
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/program"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white transition-colors min-h-[44px]"
          >
            <Calendar className="w-3.5 h-3.5 text-[#DFFF00]" />
            <span>Jadwal</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-300 hover:text-white transition-colors min-h-[44px]"
          >
            <Home className="w-3.5 h-3.5 text-lime-400" />
            <span>Beranda</span>
          </Link>
        </div>
      </header>

      <ProgressDashboard />
    </main>
  );
}

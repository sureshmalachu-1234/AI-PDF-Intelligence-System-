"use client";

import { ArrowRight, FileText, LockKeyhole, MessageCircle, Sparkles, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f9ff] text-slate-950">
      <header className="mx-auto flex h-20 max-w-[1280px] items-center justify-between px-5 sm:px-8">
        <a href="/" className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <Sparkles className="size-5" />
          </span>
          <span className="text-sm font-bold">PDF Intelligence</span>
        </a>
        <nav className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
          <a href="#features" className="transition hover:text-indigo-600">Features</a>
          <a href="#workflow" className="transition hover:text-indigo-600">How it works</a>
          <a href="/dashboard" className="transition hover:text-indigo-600">Sign in</a>
        </nav>
        <a
          href="/dashboard"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          Open dashboard
          <ArrowRight className="size-4" />
        </a>
      </header>

      <section className="relative border-t border-indigo-100">
        <div className="absolute left-[-8%] top-[-30%] size-96 rounded-full bg-indigo-200/50 blur-3xl" />
        <div className="absolute right-[-8%] top-20 size-96 rounded-full bg-cyan-200/40 blur-3xl" />
        <div className="relative mx-auto grid max-w-[1280px] items-center gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:py-28">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-4 py-2 text-xs font-bold text-indigo-700 shadow-sm">
              <Sparkles className="size-3.5" />
              AI-powered document workspace
            </div>
            <h1 className="mt-7 max-w-2xl text-5xl font-bold leading-[1.02] tracking-[-0.05em] sm:text-7xl">
              Understand every PDF
              <span className="block text-indigo-600">in minutes.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              Upload research, reports, and manuals to search, summarize, and discuss the content with a private local AI.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="/dashboard"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white shadow-xl shadow-indigo-200 transition hover:bg-indigo-700"
              >
                <UploadCloud className="size-4" />
                Start with a PDF
              </a>
              <a
                href="#features"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-indigo-200 bg-white px-6 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-50"
              >
                Explore features
              </a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs font-semibold text-slate-500">
              <span className="flex items-center gap-2"><LockKeyhole className="size-3.5 text-indigo-500" /> Secure sessions</span>
              <span className="flex items-center gap-2"><FileText className="size-3.5 text-indigo-500" /> PDF library</span>
              <span className="flex items-center gap-2"><MessageCircle className="size-3.5 text-indigo-500" /> AI chat</span>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-5 rounded-[36px] bg-indigo-200/35 blur-2xl" />
            <div className="relative overflow-hidden rounded-[28px] border border-white bg-white p-4 shadow-2xl shadow-indigo-950/15">
              <div className="flex items-center justify-between border-b border-slate-100 px-3 pb-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-indigo-600 text-white"><FileText className="size-4" /></span>
                  <div>
                    <p className="text-xs font-bold">Market Research.pdf</p>
                    <p className="mt-1 text-[10px] text-slate-400">24 pages · Uploaded today</p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">Ready</span>
              </div>
              <div className="grid grid-cols-[0.7fr_1.3fr] gap-3 pt-4">
                <div className="rounded-2xl bg-slate-100 p-3">
                  <div className="h-2 w-16 rounded-full bg-slate-300" />
                  <div className="mt-4 space-y-2">
                    {[85, 100, 72, 92, 64, 88].map((width) => (
                      <div key={width} className="h-1.5 rounded-full bg-slate-300" style={{ width: `${width}%` }} />
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
                  <div className="ml-auto max-w-[85%] rounded-xl bg-indigo-600 px-3 py-2 text-xs text-white">Summarize the key findings</div>
                  <div className="mt-3 max-w-[95%] rounded-xl bg-white p-3 text-xs leading-5 text-slate-600 shadow-sm">
                    <strong className="text-slate-900">Key findings</strong>
                    <p className="mt-1">Three growth opportunities are identified across enterprise adoption.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-[1280px] px-5 py-20 sm:px-8">
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-500">One focused workspace</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Everything you need to work with PDFs.</h2>
        </div>
        <div id="workflow" className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            { Icon: UploadCloud, title: "Upload documents", description: "Add PDFs up to 25 MB and keep them in a searchable library." },
            { Icon: FileText, title: "Read and organize", description: "Move between documents and preserve your document chat history." },
            { Icon: MessageCircle, title: "Ask with context", description: "Get concise answers grounded in the selected document." },
          ].map(({ Icon, title, description }) => (
            <article key={title} className="rounded-[24px] border border-indigo-100 bg-white p-6 shadow-sm">
              <span className="grid size-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

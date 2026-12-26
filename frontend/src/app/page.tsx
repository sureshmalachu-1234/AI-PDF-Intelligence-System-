import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f7f9fc] text-slate-950">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <a href="#" className="flex items-center gap-2 font-semibold">
          <span className="grid size-9 place-items-center rounded-xl bg-blue-600 text-white">
            AI
          </span>
          PDF Intelligence
        </a>
        <nav className="hidden items-center gap-8 text-sm text-slate-600 sm:flex">
          <a href="#features" className="transition hover:text-slate-950">
            Features
          </a>
          <a href="#how-it-works" className="transition hover:text-slate-950">
            How it works
          </a>
        </nav>
        <Button size="sm">Get started</Button>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-20 lg:grid-cols-[1.1fr_0.9fr] lg:py-28">
        <div>
          <p className="mb-5 inline-flex rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700">
            AI-powered PDF research
          </p>
          <h1 className="max-w-2xl text-5xl font-bold tracking-tight sm:text-6xl">
            Understand your PDFs in minutes.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Upload research papers, ask questions, and get clear summaries
            without reading every page.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg">Upload a PDF</Button>
            <Button size="lg" variant="outline">
              See how it works
            </Button>
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-blue-900/5">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500">Your document</p>
              <p className="font-medium">research-paper.pdf</p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              Ready
            </span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-5">
            <p className="text-sm font-medium text-slate-800">Quick summary</p>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              This paper explores how artificial intelligence can improve
              document understanding and make research easier to navigate.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-2xl font-semibold">12</p>
              <p className="text-sm text-slate-500">Key insights</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-2xl font-semibold">5</p>
              <p className="text-sm text-slate-500">Suggested questions</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-6 py-20">
          <h2 className="text-3xl font-bold tracking-tight">
            Everything you need to explore a PDF
          </h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Summarize", "Get the main ideas without reading every page."],
              ["Ask questions", "Chat with your document and get clear answers."],
              ["Find insights", "Discover key concepts, themes, and takeaways."],
              ["Take a quiz", "Test your understanding with questions from your PDF."],
            ].map(([title, description]) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200 p-6"
              >
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-2 leading-6 text-slate-600">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="mx-auto max-w-6xl px-6 py-20">
        <div className="rounded-3xl bg-slate-950 px-8 py-12 text-white">
          <p className="text-sm font-medium text-blue-300">Simple workflow</p>
          <h2 className="mt-3 text-3xl font-bold">
            Upload. Understand. Explore.
          </h2>
          <p className="mt-4 max-w-2xl text-slate-300">
            A focused experience for turning long documents into useful
            knowledge.
          </p>
        </div>
      </section>
    </main>
  );
}

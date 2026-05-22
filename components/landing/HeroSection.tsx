import { Search } from "lucide-react";

export function HeroSection() {
  return (
    <section className="bg-[#0b0d17] py-20 overflow-hidden">
      <div className="container">
        <div className="max-w-lg mx-auto text-center space-y-6">
          <h1 className="text-4xl md:text-5xl font-black text-white leading-tight tracking-tight">
            Find your next{" "}
            <span className="bg-gradient-to-r from-jungle-teal to-granite bg-clip-text text-transparent">
              experience
            </span>
          </h1>
          <form
            action="/events"
            method="GET"
            className="flex items-center bg-white/10 border border-white/10 rounded-2xl p-1.5 backdrop-blur-sm"
          >
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40 pointer-events-none" />
              <input
                name="q"
                type="search"
                placeholder="Search events, artists, venues…"
                className="w-full h-11 pl-11 pr-4 bg-transparent text-white placeholder:text-white/30 text-sm focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors shrink-0"
            >
              Search
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

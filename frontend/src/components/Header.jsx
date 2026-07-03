import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Droplets, ArrowUpRight } from "lucide-react";

export const Header = ({ variant = "default" }) => {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isTransparentTop = variant === "transparent" && !scrolled;
  return (
    <header
      data-testid="site-header"
      className={
        "sticky top-0 z-40 w-full border-b transition-colors duration-300 " +
        (isTransparentTop
          ? "bg-transparent border-transparent"
          : "backdrop-blur-xl bg-[#F7F5F0]/85 border-[#E3E0D8]")
      }
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between">
        <Link to="/" data-testid="header-logo" className="flex items-center gap-2 group">
          <div className={"w-9 h-9 flex items-center justify-center transition-colors " + (isTransparentTop ? "bg-[#F7F5F0]" : "bg-[#1C3326]")}>
            <Droplets className={"w-5 h-5 transition-colors " + (isTransparentTop ? "text-[#1C3326]" : "text-[#F7F5F0]")} strokeWidth={1.5} />
          </div>
          <div className="leading-tight">
            <div className={"font-display font-black text-lg tracking-tighter transition-colors " + (isTransparentTop ? "text-[#F7F5F0]" : "text-[#1C3326]")}>
              JAL·PATRA
            </div>
            <div className={"font-mono text-[10px] uppercase tracking-widest transition-colors " + (isTransparentTop ? "text-[#F7F5F0]/70" : "text-[#8E9287]")}>
              Lake Intelligence
            </div>
          </div>
        </Link>
        <nav className="flex items-center gap-6">
          <a
            href="#how"
            data-testid="nav-how-it-works"
            className={"hidden md:inline text-sm transition-colors " + (isTransparentTop ? "text-[#F7F5F0]/90 hover:text-[#E8A365]" : "text-[#1C3326] hover:text-[#C85A3C]")}
          >
            How it works
          </a>
          <a
            href="#mission"
            data-testid="nav-mission"
            className={"hidden md:inline text-sm transition-colors " + (isTransparentTop ? "text-[#F7F5F0]/90 hover:text-[#E8A365]" : "text-[#1C3326] hover:text-[#C85A3C]")}
          >
            Mission
          </a>
          <Link
            to="/analyze"
            data-testid="header-cta-analyze"
            className={
              "inline-flex items-center gap-1 px-4 py-2 text-sm font-medium transition-colors " +
              (isTransparentTop
                ? "bg-[#E8A365] text-[#1C3326] hover:bg-[#F7F5F0]"
                : "bg-[#1C3326] text-[#F7F5F0] hover:bg-[#C85A3C]")
            }
          >
            Analyze a lake
            <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </nav>
      </div>
    </header>
  );
};

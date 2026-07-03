import React from "react";
import { Link } from "react-router-dom";
import { Droplets, ArrowUpRight } from "lucide-react";

export const Header = ({ variant = "default" }) => {
  const isTransparent = variant === "transparent";
  return (
    <header
      data-testid="site-header"
      className={
        "sticky top-0 z-40 w-full border-b " +
        (isTransparent
          ? "bg-transparent border-transparent"
          : "backdrop-blur-xl bg-[#F7F5F0]/70 border-[#E3E0D8]")
      }
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between">
        <Link to="/" data-testid="header-logo" className="flex items-center gap-2 group">
          <div className="w-9 h-9 bg-[#1C3326] flex items-center justify-center">
            <Droplets className="w-5 h-5 text-[#F7F5F0]" strokeWidth={1.5} />
          </div>
          <div className="leading-tight">
            <div className="font-display font-black text-[#1C3326] text-lg tracking-tighter">
              JAL·PATRA
            </div>
            <div className="font-mono text-[10px] text-[#8E9287] uppercase tracking-widest">
              Lake Intelligence
            </div>
          </div>
        </Link>
        <nav className="flex items-center gap-6">
          <a
            href="#how"
            data-testid="nav-how-it-works"
            className="hidden md:inline text-sm text-[#1C3326] hover:text-[#C85A3C] transition-colors"
          >
            How it works
          </a>
          <a
            href="#mission"
            data-testid="nav-mission"
            className="hidden md:inline text-sm text-[#1C3326] hover:text-[#C85A3C] transition-colors"
          >
            Mission
          </a>
          <Link
            to="/analyze"
            data-testid="header-cta-analyze"
            className="inline-flex items-center gap-1 bg-[#1C3326] text-[#F7F5F0] px-4 py-2 text-sm font-medium hover:bg-[#C85A3C] transition-colors"
          >
            Analyze a lake
            <ArrowUpRight className="w-4 h-4" strokeWidth={1.5} />
          </Link>
        </nav>
      </div>
    </header>
  );
};

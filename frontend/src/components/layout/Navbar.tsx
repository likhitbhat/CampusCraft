import { useState } from "react";
import { Layout, ShieldCheck, SignOut } from "@phosphor-icons/react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/", label: "Home" },
  { to: "/services", label: "Services" },
  { to: "/pricing", label: "Pricing" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setOpen(false);
    navigate("/");
  };

  return (
    <>
      {/* Floating compact navigation bar (B7) */}
      <header className="fixed top-4 left-0 right-0 z-40 flex justify-center px-4 pointer-events-none">
        <div className="pointer-events-auto flex w-full max-w-5xl items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/85 p-2 shadow-sm backdrop-blur-md">
          <Link
            to="/"
            className="flex items-center gap-2 rounded-lg px-2 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600"
          >
            <img
              src="/logo.png"
              alt="CampusCraft logo"
              className="h-8 w-8 rounded-lg object-cover"
            />
            <span className="title-2 font-semibold tracking-tight text-slate-950">
              Campus<span className="text-cyan-700">Craft</span>
            </span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "rounded-lg px-3 py-2 title-4 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600",
                    isActive
                      ? "bg-slate-100 text-slate-950 font-semibold"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                {user.role === "admin" ? (
                  <Button asChild variant="navy" size="sm">
                    <Link to="/admin">
                      <ShieldCheck size={16} weight="bold" />
                      Admin panel
                    </Link>
                  </Button>
                ) : (
                  <>
                    <Button asChild variant="outline" size="sm">
                      <Link to="/dashboard">
                        <Layout size={16} />
                        Dashboard
                      </Link>
                    </Button>
                    <Button asChild variant="navy" size="sm">
                      <Link to="/submit">Submit project</Link>
                    </Button>
                  </>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleLogout}
                  aria-label="Sign out"
                >
                  <SignOut size={16} />
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">Login</Link>
                </Button>
                <Button asChild variant="navy" size="sm">
                  <Link to="/submit">Submit project</Link>
                </Button>
              </>
            )}
          </div>

          {/* Animated menu toggle (B7) */}
          <button
            type="button"
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-800 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 md:hidden cursor-pointer"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
          >
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
            <span
              className={cn(
                "absolute h-0.5 w-5 rounded-full bg-slate-900 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open ? "rotate-45 translate-y-0" : "-translate-y-1.5"
              )}
            />
            <span
              className={cn(
                "absolute h-0.5 w-5 rounded-full bg-slate-900 transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open ? "opacity-0" : "opacity-100"
              )}
            />
            <span
              className={cn(
                "absolute h-0.5 w-5 rounded-full bg-slate-900 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open ? "-rotate-45 translate-y-0" : "translate-y-1.5"
              )}
            />
          </button>
        </div>
      </header>

      {/* Full-height mobile menu panel with staggered link entrance (B7) */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-0 z-30 flex flex-col justify-between bg-slate-50/95 px-6 pt-24 pb-8 backdrop-blur-xl md:hidden"
        >
          <nav className="flex flex-col gap-2">
            {navItems.map((item, idx) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setOpen(false)}
                style={{ animationDelay: `${Math.min(idx * 60, 360)}ms` }}
                className={({ isActive }) =>
                  cn(
                    "animate-cc-menu-link rounded-xl px-4 py-3 heading-5 transition-colors duration-300",
                    isActive
                      ? "bg-white border border-slate-200 text-slate-950"
                      : "text-slate-700 hover:bg-white/70"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div
            style={{ animationDelay: "360ms" }}
            className="animate-cc-menu-link flex flex-col gap-3 border-t border-slate-200 pt-6"
          >
            {user ? (
              <>
                <Button asChild variant="navy" size="lg" onClick={() => setOpen(false)}>
                  <Link to={user.role === "admin" ? "/admin" : "/dashboard"}>
                    {user.role === "admin" ? "Admin dashboard" : "Student dashboard"}
                  </Link>
                </Button>
                {user.role === "student" && (
                  <Button asChild variant="outline" size="lg" onClick={() => setOpen(false)}>
                    <Link to="/submit">Submit project</Link>
                  </Button>
                )}
                <Button variant="ghost" size="lg" onClick={handleLogout}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="navy" size="lg" onClick={() => setOpen(false)}>
                  <Link to="/submit">Submit project</Link>
                </Button>
                <div className="grid grid-cols-2 gap-3">
                  <Button asChild variant="outline" size="lg" onClick={() => setOpen(false)}>
                    <Link to="/login">Login</Link>
                  </Button>
                  <Button asChild variant="outline" size="lg" onClick={() => setOpen(false)}>
                    <Link to="/register">Register</Link>
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

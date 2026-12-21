import { useEffect, useState } from "react";
import { Layout, ShieldCheck, SignOut } from "@phosphor-icons/react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { AdminNotificationBell } from "@/components/admin/AdminNotificationBell";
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

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleLogout = async () => {
    await logout();
    setOpen(false);
    navigate("/");
  };

  return (
    <>
      <header className="sticky top-0 z-40 h-16 border-b border-[#f4efe6]/10 bg-[#161923]/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg py-1 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9aa5b]"
          >
            <img
              src="/logo.png"
              alt="CampusCraft mark"
              width={32}
              height={32}
              className="h-8 w-8 rounded-md object-cover"
            />
            <span className="text-[17px] font-medium tracking-[-0.01em] text-[#f4efe6]">
              CampusCraft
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
                    "rounded-lg px-3 py-1.5 text-sm transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9aa5b]",
                    isActive
                      ? "bg-[#252a38] text-[#f4efe6] font-medium"
                      : "text-[#b3b6c2] hover:text-[#f4efe6]"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <Link
                  to={user.role === "admin" ? "/admin" : "/dashboard"}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-[#b3b6c2] transition-colors duration-150 hover:text-[#f4efe6]"
                >
                  {user.role === "admin" ? <ShieldCheck size={16} /> : <Layout size={16} />}
                  <span>{user.role === "admin" ? "Admin console" : "Dashboard"}</span>
                </Link>
                {user.role === "admin" && <AdminNotificationBell />}
                {user.role === "student" && (
                  <Button asChild variant="accent" size="sm">
                    <Link to="/submit">Submit project</Link>
                  </Button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#b3b6c2] transition-colors duration-150 hover:bg-[#252a38] hover:text-[#f4efe6] cursor-pointer"
                >
                  <SignOut size={16} />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-2.5 py-1.5 text-sm text-[#b3b6c2] transition-colors duration-150 hover:text-[#f4efe6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9aa5b]"
                >
                  Login
                </Link>
                <Button asChild variant="accent" size="sm">
                  <Link to="/submit">Submit project</Link>
                </Button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            {user?.role === "admin" && <AdminNotificationBell />}
            <button
              type="button"
              className="relative flex h-9 w-9 items-center justify-center rounded-lg text-[#f4efe6] transition-colors duration-150 hover:bg-[#252a38] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9aa5b] cursor-pointer"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={open}
            >
            <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
            <span
              className={cn(
                "absolute h-0.5 w-5 bg-[#f4efe6] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open ? "rotate-45 translate-y-0" : "-translate-y-1.5"
              )}
            />
            <span
              className={cn(
                "absolute h-0.5 w-5 bg-[#f4efe6] transition-opacity duration-150 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open ? "opacity-0" : "opacity-100"
              )}
            />
            <span
              className={cn(
                "absolute h-0.5 w-5 bg-[#f4efe6] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open ? "-rotate-45 translate-y-0" : "translate-y-1.5"
              )}
            />
          </button>
          </div>
        </div>
      </header>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-x-0 top-16 bottom-0 z-30 flex flex-col justify-between bg-[#161923] px-6 py-6 md:hidden"
        >
          <nav className="flex flex-col gap-1">
            {navItems.map((item, idx) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setOpen(false)}
                style={{ animationDelay: `${Math.min(idx * 45, 240)}ms` }}
                className={({ isActive }) =>
                  cn(
                    "animate-cc-menu-link rounded-lg px-4 py-3 text-lg transition-colors duration-150",
                    isActive
                      ? "bg-[#1c202c] text-[#f4efe6] border border-[#f4efe6]/10"
                      : "text-[#b3b6c2] hover:bg-[#1c202c]/60 hover:text-[#f4efe6]"
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div
            style={{ animationDelay: "220ms" }}
            className="animate-cc-menu-link flex flex-col gap-3 border-t border-[#f4efe6]/10 pt-6"
          >
            {user ? (
              <>
                <Button asChild variant="accent" size="lg" onClick={() => setOpen(false)}>
                  <Link to={user.role === "admin" ? "/admin" : "/dashboard"}>
                    {user.role === "admin" ? "Admin dashboard" : "Student dashboard"}
                  </Link>
                </Button>
                {user.role === "student" && (
                  <Button asChild variant="dark-outline" size="lg" onClick={() => setOpen(false)}>
                    <Link to="/submit">Submit project</Link>
                  </Button>
                )}
                <Button variant="dark-ghost" size="lg" onClick={handleLogout}>
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="accent" size="lg" onClick={() => setOpen(false)}>
                  <Link to="/submit">Submit project</Link>
                </Button>
                <div className="grid grid-cols-2 gap-3">
                  <Button asChild variant="dark-outline" size="lg" onClick={() => setOpen(false)}>
                    <Link to="/login">Login</Link>
                  </Button>
                  <Button asChild variant="dark-outline" size="lg" onClick={() => setOpen(false)}>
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

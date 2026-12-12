import { Link } from "react-router-dom";
import { BookOpenCheck, MessageCircle, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-3 md:col-span-1">
            <Link to="/" className="flex items-center gap-2.5 text-white">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-400">
                <BookOpenCheck className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold tracking-tight">
                Campus<span className="text-cyan-400">Craft</span>
              </span>
            </Link>
            <p className="text-sm text-slate-400 leading-relaxed">
              Professional academic project presentations, reports, synopsis, and UML diagrams
              tailored to your college template.
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white">
              Platform
            </h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/services" className="hover:text-cyan-400 transition-colors">
                  Services
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-cyan-400 transition-colors">
                  Pricing Estimates
                </Link>
              </li>
              <li>
                <Link to="/how-it-works" className="hover:text-cyan-400 transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link to="/submit" className="hover:text-cyan-400 transition-colors">
                  Submit Project
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white">
              Account
            </h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/register" className="hover:text-cyan-400 transition-colors">
                  Student Registration
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-cyan-400 transition-colors">
                  Student Login
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-cyan-400 transition-colors">
                  Student Dashboard
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1.5 hover:text-cyan-400 transition-colors"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Admin Portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white">
              Support & Policy
            </h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-400">
              <li>
                <Link to="/about" className="hover:text-cyan-400 transition-colors">
                  About CampusCraft
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-cyan-400 transition-colors">
                  Contact & WhatsApp Support
                </Link>
              </li>
              <li className="flex items-start gap-2 pt-1 text-xs text-slate-400">
                <MessageCircle className="h-4 w-4 shrink-0 text-cyan-400 mt-0.5" />
                <span>
                  No online payments collected on-site. All enquiries are confirmed via WhatsApp
                  before our coordinator contacts you.
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} CampusCraft. All rights reserved.</p>
          <p>Private document handling • Official WhatsApp Business Cloud API workflow</p>
        </div>
      </div>
    </footer>
  );
}

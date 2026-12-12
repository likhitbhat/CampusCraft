import { ShieldCheck, WhatsappLogo } from "@phosphor-icons/react";
import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-4 md:col-span-1">
            <Link to="/" className="flex items-center gap-2.5 text-white">
              <img
                src="/logo.png"
                alt="CampusCraft logo"
                className="h-9 w-9 rounded-lg object-cover border border-slate-800"
              />
              <span className="title-2 font-semibold tracking-tight">
                Campus<span className="text-cyan-400">Craft</span>
              </span>
            </Link>
            <p className="body-6 text-slate-400">
              Academic project presentations, reports, synopses, and custom builds prepared
              around your college template.
            </p>
          </div>

          <div>
            <h4 className="title-5 uppercase tracking-wider text-white">Platform</h4>
            <ul className="mt-4 space-y-2.5 body-6">
              <li>
                <Link to="/services" className="hover:text-cyan-400 transition-colors duration-300">
                  Services
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-cyan-400 transition-colors duration-300">
                  Pricing estimates
                </Link>
              </li>
              <li>
                <Link
                  to="/how-it-works"
                  className="hover:text-cyan-400 transition-colors duration-300"
                >
                  How it works
                </Link>
              </li>
              <li>
                <Link to="/submit" className="hover:text-cyan-400 transition-colors duration-300">
                  Submit project
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="title-5 uppercase tracking-wider text-white">Account</h4>
            <ul className="mt-4 space-y-2.5 body-6">
              <li>
                <Link to="/register" className="hover:text-cyan-400 transition-colors duration-300">
                  Student registration
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-cyan-400 transition-colors duration-300">
                  Student login
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-cyan-400 transition-colors duration-300">
                  Student dashboard
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1.5 hover:text-cyan-400 transition-colors duration-300"
                >
                  <ShieldCheck size={14} />
                  Admin portal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="title-5 uppercase tracking-wider text-white">Legal &amp; support</h4>
            <ul className="mt-4 space-y-2.5 body-6 text-slate-400">
              <li>
                <Link to="/about" className="hover:text-cyan-400 transition-colors duration-300">
                  About CampusCraft
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-cyan-400 transition-colors duration-300">
                  Contact &amp; WhatsApp support
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-cyan-400 transition-colors duration-300">
                  Privacy policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-cyan-400 transition-colors duration-300">
                  Terms of service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-slate-800 pt-6 caption-4 text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} CampusCraft. All rights reserved.</p>
          <p className="inline-flex items-center gap-2 text-slate-400">
            <WhatsappLogo size={16} className="text-emerald-400 shrink-0" />
            No online payments collected. Enquiries confirm directly on WhatsApp.
          </p>
        </div>
      </div>
    </footer>
  );
}

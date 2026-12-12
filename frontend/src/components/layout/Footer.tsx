import { ShieldCheck, WhatsappLogo } from "@phosphor-icons/react";
import { Link } from "react-router-dom";

export function Footer() {
  return (
    <footer className="border-t border-[#f4efe6]/10 bg-[#161923] text-[#b3b6c2]">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-4 md:col-span-1">
            <Link to="/" className="flex items-center gap-2.5 text-[#f4efe6]">
              <img
                src="/logo.png"
                alt="CampusCraft mark"
                width={32}
                height={32}
                className="h-8 w-8 rounded-md object-cover"
              />
              <span className="text-[17px] font-medium tracking-[-0.01em]">CampusCraft</span>
            </Link>
            <p className="body-6 text-[#878c9c]">
              Academic project presentations, reports, synopses, and custom builds prepared around
              your college template.
            </p>
          </div>

          <div>
            <h4 className="text-[13px] font-medium text-[#f4efe6]">Platform</h4>
            <ul className="mt-4 space-y-2.5 body-6">
              <li>
                <Link
                  to="/services"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  Services
                </Link>
              </li>
              <li>
                <Link
                  to="/pricing"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  Pricing estimates
                </Link>
              </li>
              <li>
                <Link
                  to="/how-it-works"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  How it works
                </Link>
              </li>
              <li>
                <Link
                  to="/submit"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  Submit project
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-[13px] font-medium text-[#f4efe6]">Account</h4>
            <ul className="mt-4 space-y-2.5 body-6">
              <li>
                <Link
                  to="/register"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  Student registration
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  Student login
                </Link>
              </li>
              <li>
                <Link
                  to="/dashboard"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  Student dashboard
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1.5 hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  <ShieldCheck size={16} />
                  <span>Admin portal</span>
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-[13px] font-medium text-[#f4efe6]">Legal &amp; support</h4>
            <ul className="mt-4 space-y-2.5 body-6">
              <li>
                <Link
                  to="/about"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  About CampusCraft
                </Link>
              </li>
              <li>
                <Link
                  to="/contact"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  Contact &amp; WhatsApp support
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  Privacy policy
                </Link>
              </li>
              <li>
                <Link
                  to="/terms"
                  className="hover:text-[#d9aa5b] transition-colors duration-150"
                >
                  Terms of service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-[#f4efe6]/10 pt-6 caption-4 text-[#878c9c] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} CampusCraft. All rights reserved.</p>
          <p className="inline-flex items-center gap-2 text-[#b3b6c2]">
            <WhatsappLogo size={16} className="text-[#4cc38a] shrink-0" />
            <span>No online payments collected. Enquiries confirm directly on WhatsApp.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}

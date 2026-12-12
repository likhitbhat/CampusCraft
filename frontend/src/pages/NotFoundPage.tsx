import { ArrowLeft, Compass, FilePlus } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { usePageMeta } from "@/lib/usePageMeta";

export function NotFoundPage() {
  usePageMeta({
    title: "Page Not Found | CampusCraft",
    description: "The requested CampusCraft page could not be found.",
    path: "/404",
    noIndex: true,
  });

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="font-mono text-xs text-[#8f6214] tabular">Error 404</p>
      <h1 className="font-display heading-2 mt-3 text-[#1f1b16]">
        We could not find that page
      </h1>
      <p className="mt-3 body-3 text-[#5e554a]">
        The link may be outdated or mistyped. Head back to the homepage, browse documentation
        services, or start a project enquiry.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button asChild variant="navy">
          <Link to="/">
            <ArrowLeft size={16} />
            <span>Back to home</span>
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/services">
            <Compass size={16} />
            <span>Explore services</span>
          </Link>
        </Button>
        <Button asChild variant="accent">
          <Link to="/submit">
            <FilePlus size={16} />
            <span>Submit project</span>
          </Link>
        </Button>
      </div>
    </div>
  );
}

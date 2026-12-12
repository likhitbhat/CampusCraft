import { ArrowLeft, Compass, FilePlus2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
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
      <Badge variant="cyan" className="font-mono">
        404 • Page Not Found
      </Badge>
      <h1 className="mt-4 text-4xl font-extrabold text-slate-950">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-3 text-slate-600 leading-relaxed">
        The link may be outdated or mistyped. You can head back to the homepage, explore our
        documentation services, or submit a project enquiry.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button asChild variant="navy">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/services">
            <Compass className="h-4 w-4" />
            Explore Services
          </Link>
        </Button>
        <Button asChild variant="accent">
          <Link to="/submit">
            <FilePlus2 className="h-4 w-4" />
            Submit Project
          </Link>
        </Button>
      </div>
    </div>
  );
}

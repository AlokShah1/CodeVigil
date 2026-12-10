import React from "react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui.jsx";

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <p className="text-sm font-medium text-brand">404</p>
        <h1 className="mt-2 text-2xl font-semibold text-ink">Page not found</h1>
        <p className="mt-2 text-sm text-muted">The page you requested does not exist or may have moved.</p>
        <div className="mt-5 flex justify-center gap-3">
          <Link to="/"><Button>Go to dashboard</Button></Link>
          <Link to="/history"><Button variant="secondary">View history</Button></Link>
        </div>
      </div>
    </div>
  );
}

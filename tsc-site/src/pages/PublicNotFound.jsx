import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useSite } from "../context/SiteContext";
import Seo from "../seo/Seo";
import { api } from "../lib/api";

export default function PublicNotFound({ title, message }) {
  const location = useLocation();
  const { settings } = useSite();
  const brand = settings.brandName || "Total Support Care";

  useEffect(() => {
    const path = `${location.pathname}${location.search}`;
    api.reportPageMiss(path).catch(() => {});
  }, [location.pathname, location.search]);

  return (
    <div className="section section-paper">
      <Seo
        title={`Page not found | ${brand}`}
        description="The page you requested is not available."
        path={location.pathname}
        noindex
      />
      <div className="section-inner cms-dyn-prose" style={{ maxWidth: "40rem" }}>
        <p className="section-kicker">404</p>
        <h1 className="section-title">{title || "This page isn't available"}</h1>
        <p className="section-lead">
          {message ||
            "We couldn't find that address. Check the link or head back to the homepage."}
        </p>
        <p>
          <Link className="btn btn-solid" to="/">
            Back to home
          </Link>{" "}
          <Link className="btn btn-outline" to="/contact">
            Contact us
          </Link>
        </p>
      </div>
    </div>
  );
}
import { Link } from "react-router-dom";
import { useSite } from "../context/SiteContext";
import Seo from "../seo/Seo";

export default function PublicError({ resetError }) {
  const { settings } = useSite();
  const brand = settings.brandName || "Total Support Care";

  return (
    <div className="section section-paper">
      <Seo
        title={`Something went wrong | ${brand}`}
        description="A temporary error occurred."
        path="/"
        noindex
      />
      <div className="section-inner cms-dyn-prose" style={{ maxWidth: "40rem" }}>
        <p className="section-kicker">Error</p>
        <h1 className="section-title">Something went wrong</h1>
        <p className="section-lead">
          Please try again. If the problem continues, contact {brand}.
        </p>
        <p>
          <button type="button" className="btn btn-solid" onClick={() => resetError?.()}>
            Try again
          </button>{" "}
          <Link className="btn btn-outline" to="/">
            Home
          </Link>
        </p>
      </div>
    </div>
  );
}
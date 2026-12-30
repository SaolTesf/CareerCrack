import { Link } from "react-router-dom";
import type { Application } from "../api";

export const CompanyLink = ({ application }: { application: Application }) => {
  const id = application.companyId || application.company?.id;
  return id ? (
    <Link to={`/companies?companyId=${id}`}>
      {application.companyName || application.company?.name}
    </Link>
  ) : (
    application.companyName
  );
};

import { Link } from "react-router";
import { img, npr, TYPE_LABEL } from "../api.jsx";

export default function ListingCard({ listing: l, badge }) {
  return (
    <li className="overflow-hidden rounded-lg border border-stone-200 bg-white transition hover:shadow-md">
      <Link to={`/listings/${l.id}`}>
        <div className="aspect-[4/3] bg-stone-200">
          {l.photos[0] && <img src={img(l.photos[0], 600)} alt="" loading="lazy" className="h-full w-full object-cover" />}
        </div>
        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-stone-500">{TYPE_LABEL[l.type]} · {l.area}</span>
            {badge}
          </div>
          <p className="mt-1 font-medium">{l.title}</p>
          <p className="mt-1 font-semibold text-emerald-700">{npr(l.rentNpr)} / month</p>
          {l.facilities?.length > 0 && (
            <p className="mt-2 truncate text-xs text-stone-500">{l.facilities.map((f) => f.name).join(" · ")}</p>
          )}
        </div>
      </Link>
    </li>
  );
}

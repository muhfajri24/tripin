import React from 'react';
import { TrendingUp, Star } from 'lucide-react';
import PlaceImage from './PlaceImage';

function RecommendationCard({ rec, onClick }) {
  const { destination, tagline, image, rating, avgBudget, duration, tags, trendingScore } = rec;
  return (
    <div
      className="relative rounded-2xl overflow-hidden h-36 sm:h-40 lg:h-52 cursor-pointer group card-hover"
      onClick={onClick}
    >
      <PlaceImage
        src={image}
        alt={`${destination} — ${tagline || 'Destinasi rekomendasi Indonesia'}`}
        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

      {/* Trending badge */}
      {trendingScore >= 90 && (
        <div className="absolute top-2 left-2 lg:top-3 lg:left-3 flex items-center gap-1 bg-coral text-white text-[10px] lg:text-xs px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-full font-semibold">
          <TrendingUp size={10} />
          Trending
        </div>
      )}

      {/* Rating */}
      <div className="absolute top-2 right-2 lg:top-3 lg:right-3 flex items-center gap-1 bg-black/40 backdrop-blur-sm text-white text-[10px] lg:text-xs px-2 py-0.5 lg:py-1 rounded-full">
        <Star size={10} className="fill-yellow-trip text-yellow-trip" />
        <span>{rating}</span>
      </div>

      {/* Content */}
      <div className="absolute bottom-0 left-0 right-0 p-2.5 sm:p-3 lg:p-4">
        <h3 className="text-white font-bold text-[13px] sm:text-sm lg:text-base leading-tight line-clamp-1">{destination}</h3>
        <p className="text-white/75 text-[10.5px] lg:text-xs mt-0.5 line-clamp-1">{tagline}</p>
        <div className="flex items-center justify-between mt-1.5 lg:mt-2 gap-1">
          <div className="hidden sm:flex flex-wrap gap-1">
            {tags.slice(0, 2).map((tag) => (
              <span key={tag} className="text-[10px] lg:text-xs bg-white/20 text-white px-2 py-0.5 rounded-full backdrop-blur-sm">
                {tag}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2 lg:block lg:text-right">
            <p className="text-white text-[10px] lg:text-xs opacity-75">{duration}</p>
            <p className="text-yellow-trip text-[10.5px] lg:text-xs font-semibold">~{avgBudget}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RecommendationCard;


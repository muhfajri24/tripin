import React from 'react';
import { MapPin, Star, Clock, Bookmark, BookmarkCheck } from 'lucide-react';
import { formatCurrency, getCategoryColor } from '../data/mockData';
import PlaceImage from './PlaceImage';

function DestinationCard({ destination, onSave, onClick, variant = 'default' }) {
  const {
    name, city, image, rating, reviews, duration,
    ticketPrice, category, tags, saved
  } = destination;

  if (variant === 'compact') {
    return (
      <div
        className="flex items-center gap-3 bg-white rounded-2xl p-3 shadow-soft hover:shadow-card card-hover cursor-pointer"
        onClick={onClick}
      >
        <PlaceImage
          src={image}
          alt={`${name} di ${city}`}
          className="w-16 h-16 rounded-xl object-cover flex-shrink-0"
          iconSize={16}
        />
        <div className="min-w-0 flex-1">
          <h4 className="font-semibold text-charcoal text-sm truncate">{name}</h4>
          <div className="flex items-center gap-1 mt-0.5">
            <MapPin size={11} className="text-charcoal-lighter" />
            <span className="text-xs text-charcoal-lighter truncate">{city}</span>
          </div>
          <div className="flex items-center gap-1 mt-1">
            <Star size={11} className="text-yellow-trip fill-yellow-trip" />
            <span className="text-xs font-medium text-charcoal">{rating}</span>
          </div>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full font-medium flex-shrink-0 ${getCategoryColor(category)}`}>
          {category}
        </span>
      </div>
    );
  }

  return (
    <div
      className="bg-white rounded-2xl border border-[#0B4F5C]/10 overflow-hidden shadow-soft hover:shadow-card card-hover cursor-pointer group flex flex-col justify-between"
      onClick={onClick}
    >
      {/* Image */}
      <div className="relative h-28 sm:h-32 lg:h-44 overflow-hidden bg-[#EAF4F4]">
        <PlaceImage
          src={image}
          alt={`${name} di ${city}`}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />

        {/* Category badge */}
        <span className={`absolute top-2 left-2 lg:top-2.5 lg:left-2.5 text-[9.5px] sm:text-[10px] lg:text-[11px] px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-full font-bold backdrop-blur-sm ${getCategoryColor(category)}`}>
          {category}
        </span>

        {/* Save button */}
        <button
          onClick={(e) => { e.stopPropagation(); onSave && onSave(destination.id); }}
          className="absolute top-2 right-2 lg:top-2.5 lg:right-2.5 w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 bg-white/95 backdrop-blur-sm rounded-full flex items-center justify-center hover:bg-white transition-colors shadow-sm"
        >
          {saved
            ? <BookmarkCheck size={14} className="text-coral fill-coral" />
            : <Bookmark size={14} className="text-[#0B4F5C]" />
          }
        </button>

        {/* Rating */}
        <div className="absolute bottom-2 left-2 flex items-center gap-1 bg-white/90 backdrop-blur-sm rounded-full px-2 py-0.5">
          <Star size={11} className="text-yellow-trip fill-yellow-trip" />
          <span className="text-[10.5px] font-semibold text-charcoal">{rating}</span>
          <span className="text-[10px] text-charcoal-lighter">({(reviews / 1000).toFixed(1)}k)</span>
        </div>
      </div>

      {/* Content */}
      <div className="p-2.5 sm:p-3 lg:p-4 flex flex-col flex-1 justify-between gap-2 lg:gap-3">
        <div className="space-y-0.5 lg:space-y-1">
          <p className="text-[9.5px] sm:text-[10px] lg:text-[11px] font-bold uppercase tracking-[0.08em] text-[#0B4F5C] truncate">
            {city}
          </p>
          <h3 className="font-display font-semibold text-[#0A1A1C] text-[13px] sm:text-sm lg:text-base leading-snug line-clamp-2">
            {name}
          </h3>
          {tags?.length > 0 && (
            <div className="hidden lg:flex flex-wrap gap-1 pt-1">
              {tags.slice(0, 2).map((tag) => (
                <span key={tag} className="text-[11px] bg-sky text-teal px-2 py-0.5 rounded-full font-medium">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-2 lg:pt-2.5 border-t border-[#0B4F5C]/8 space-y-1.5 mt-auto">
          <div className="flex items-center gap-1 text-[10px] sm:text-[10.5px] lg:text-xs text-charcoal-lighter">
            <Clock size={11} className="flex-shrink-0" />
            <span className="truncate">{duration}</span>
          </div>
          <div>
            {ticketPrice > 0
              ? <span className="inline-block bg-[#FFF3D6] text-[#8A4F0F] font-bold text-[10px] sm:text-[10.5px] lg:text-xs px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-md">{formatCurrency(ticketPrice)}</span>
              : <span className="inline-block bg-[#FFF3D6] text-[#8A4F0F] font-bold text-[10px] sm:text-[10.5px] lg:text-xs px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-md">Gratis</span>
            }
          </div>
        </div>
      </div>
    </div>
  );
}

export default DestinationCard;


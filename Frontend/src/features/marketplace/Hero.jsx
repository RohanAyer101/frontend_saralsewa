import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CITIES } from '../../lib/constants.js';
import {
  RiCheckboxCircleLine,
  RiFlashlightLine,
  RiMapPinLine,
  RiPriceTag3Line,
  RiSearchLine,
  RiShieldCheckLine
} from 'react-icons/ri';

export default function Hero({ searchQuery, onSearchChange, selectedCity, onCityChange }) {
  const navigate = useNavigate();
  const [trackingCode, setTrackingCode] = useState('');

  const submitTracking = (event) => {
    event.preventDefault();
    const code = trackingCode.trim().toUpperCase();
    if (!code) return;
    navigate(`/track?code=${encodeURIComponent(code)}`);
  };

  return (
    <section className="hero-simple relative overflow-hidden border-b border-slate-200/80 px-4 py-14 dark:border-slate-800">
      <div className="container mx-auto max-w-5xl text-center">
        <div className="mb-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-blue-200 bg-blue-100/80 px-3 py-1.5 text-xs font-bold text-royal-900 dark:border-blue-800 dark:bg-royal-950/60 dark:text-blue-300">
          <span className="inline-flex items-center gap-1.5">
            <RiMapPinLine className="inline-icon" aria-hidden="true" /> Nepal&apos;s #1 Verified Home Maintenance Platform
          </span>
          <span className="rounded-full bg-royal-900 px-2 py-0.5 text-[10px] text-white">CTEVT Certified</span>
        </div>

        <h1 className="hero-headline mb-4 font-heading text-4xl font-black tracking-tight text-slate-900 dark:text-white sm:text-5xl lg:text-6xl">
          Certified <span className="text-royal-900 dark:text-blue-400">Plumbers &amp; Electricians</span> on Demand
        </h1>

        <p className="hero-subhead mx-auto mb-8 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
          Book CTEVT licensed plumbing, electrical and home maintenance technicians across Kathmandu, Lalitpur,
          Bhaktapur &amp; Pokhara. Standardized rates, emergency dispatch, and 7-day satisfaction warranty.
        </p>

        <div className="search-box-simple mx-auto mb-6 flex max-w-3xl flex-col items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/90 p-2 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-800/90 sm:flex-row sm:p-3">
          <div className="flex w-full flex-grow items-center gap-3 px-3">
            <span className="text-lg text-slate-400" aria-hidden="true">
              <RiSearchLine className="h-5 w-5" />
            </span>
            <input
              type="search"
              className="search-input-field w-full border-none bg-transparent text-sm text-slate-800 outline-none placeholder-slate-400 dark:text-white sm:text-base"
              placeholder="Search e.g. Pipe leakage, Short circuit, MCB fuse, Water pump, AC service..."
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              aria-label="Search services and technicians"
            />
          </div>
          <div className="w-full border-t border-slate-200 pt-2 dark:border-slate-700 sm:w-auto sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <select
              className="city-select-field w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 sm:w-48"
              value={selectedCity}
              onChange={(event) => onCityChange(event.target.value)}
              aria-label="Filter by city"
            >
              <option value="ALL">All Locations</option>
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
        </div>

        <form
          onSubmit={submitTracking}
          className="booking-tracker-bar mx-auto mb-8 flex max-w-xl items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-100/80 p-2 dark:border-slate-700 dark:bg-slate-800/60"
        >
          <label htmlFor="track-code" className="hidden pl-2 text-xs font-semibold text-slate-600 dark:text-slate-300 sm:inline">
            Track Booking Code:
          </label>
          <input
            id="track-code"
            type="text"
            placeholder="e.g. BK-C3D4E5F6"
            className="tracker-input flex-grow rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono font-bold uppercase text-slate-900 outline-none dark:border-slate-600 dark:bg-slate-900 dark:text-white sm:max-w-[200px] sm:text-sm"
            value={trackingCode}
            onChange={(event) => setTrackingCode(event.target.value)}
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm rounded-lg bg-royal-900 px-3 py-1.5 text-xs font-bold text-white shadow transition-all hover:bg-royal-800"
          >
            Track Live Status →
          </button>
        </form>

        <div className="value-props-bar mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            [RiShieldCheckLine, 'CTEVT Verified Techs'],
            [RiPriceTag3Line, 'Transparent NPR Pricing'],
            [RiFlashlightLine, 'Fast Emergency Dispatch'],
            [RiCheckboxCircleLine, '7-Day Re-Service Guarantee']
          ].map(([Icon, label]) => (
            <div
              key={label}
              className="prop-item flex items-center justify-center gap-2 rounded-xl border border-slate-200/60 bg-white/70 p-2.5 text-xs font-semibold text-slate-700 dark:border-slate-700/60 dark:bg-slate-800/50 dark:text-slate-300"
            >
              <span className="text-base text-royal-900 dark:text-blue-400" aria-hidden="true">
                <Icon />
              </span>
              {label}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

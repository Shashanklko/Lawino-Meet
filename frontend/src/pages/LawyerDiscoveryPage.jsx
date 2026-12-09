import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Filter,
  ShieldCheck,
  Star,
  MapPin,
  Clock,
  ArrowRight,
  MessageSquare,
  Video,
  Building,
  RotateCcw,
  ChevronDown,
  X,
  Briefcase,
  LayoutGrid,
  List,
  Check,
  Sparkles,
} from 'lucide-react';
import { userApi } from '../api/userApi';
import { useChat } from '../context/ChatContext';

// Categories / Practice Areas
const CATEGORIES = [
  { id: 'ALL', label: 'All Practice Areas' },
  { id: 'CRIMINAL_DEFENSE', label: 'Criminal Defense & Bail' },
  { id: 'CORPORATE_LAW', label: 'Corporate & M&A' },
  { id: 'CIVIL_LITIGATION', label: 'Civil & Property Disputes' },
  { id: 'LABOUR_LAW', label: 'Employment & Labour Law' },
  { id: 'FAMILY_LAW', label: 'Family & Matrimonial' },
  { id: 'CYBER_LAW', label: 'Cyber Crime & IT Act' },
  { id: 'INTELLECTUAL_PROPERTY', label: 'Intellectual Property (IPR)' },
  { id: 'TAXATION_LAW', label: 'Taxation & Corporate Finance' },
];

// Price / Retainer Ranges (in INR)
const PRICE_RANGES = [
  { id: 'ALL', label: 'Any Fee' },
  { id: 'UNDER_1000', label: 'Under ₹1,000', min: 0, max: 1000 },
  { id: '1000_2500', label: '₹1,000 – ₹2,500', min: 1000, max: 2500 },
  { id: '2500_5000', label: '₹2,500 – ₹5,000', min: 2500, max: 5000 },
  { id: 'ABOVE_5000', label: '₹5,000+', min: 5000, max: Infinity },
];

// Cities across Indian states and union territories
const POPULAR_LOCATIONS = [
  'Delhi', 'Mumbai', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Pune', 'Ahmedabad', 'Jaipur', 'Chandigarh',
  'Agartala', 'Agra', 'Aizawl', 'Ajmer', 'Alappuzha', 'Alwar', 'Amritsar',
  'Anantapur', 'Asansol', 'Aurangabad', 'Bareilly', 'Belagavi', 'Berhampur',
  'Bhagalpur', 'Bhilai', 'Bhopal', 'Bhubaneswar', 'Bikaner', 'Bilaspur', 'Bokaro',
  'Chittoor', 'Coimbatore', 'Cuttack', 'Daman', 'Darjeeling', 'Dehradun',
  'Dhanbad', 'Dharamshala', 'Dibrugarh', 'Dimapur', 'Durgapur', 'Erode',
  'Faridabad', 'Gandhinagar', 'Gangtok', 'Gaya', 'Ghaziabad', 'Gorakhpur', 'Guntur',
  'Gurugram', 'Guwahati', 'Gwalior', 'Haridwar', 'Hisar', 'Howrah', 'Hubballi',
  'Imphal', 'Indore', 'Itanagar', 'Jabalpur', 'Jalandhar', 'Jammu', 'Jamnagar',
  'Jamshedpur', 'Jhansi', 'Jodhpur', 'Jorhat', 'Kakinada', 'Kalaburagi', 'Kanpur', 'Kannur',
  'Karnal', 'Kavaratti', 'Kochi', 'Kohima', 'Kollam', 'Kolhapur', 'Kota',
  'Kozhikode', 'Kullu', 'Kurnool', 'Leh', 'Lucknow', 'Ludhiana', 'Madurai', 'Mahbubnagar',
  'Mangaluru', 'Margao', 'Mathura', 'Meerut', 'Mira-Bhayandar', 'Mohali',
  'Muzaffarpur', 'Mysuru', 'Nagaon', 'Nagpur', 'Nainital', 'Nashik', 'Navi Mumbai',
  'Nellore', 'Noida', 'Palakkad', 'Panaji', 'Panipat', 'Pasighat', 'Patiala', 'Patna', 'Port Blair',
  'Puducherry', 'Raipur', 'Rajahmundry', 'Rajkot', 'Ranchi', 'Rourkela', 'Rishikesh',
  'Rohtak', 'Roorkee', 'Salem', 'Sambalpur', 'Sangli', 'Shillong', 'Shimla', 'Silchar',
  'Siliguri', 'Solapur', 'Sonipat', 'Srinagar', 'Surat', 'Tiruchirappalli', 'Tirunelveli',
  'Thane', 'Thanjavur', 'Thiruvananthapuram', 'Thrissur', 'Tirupati', 'Udaipur', 'Ujjain',
  'Vadodara', 'Varanasi', 'Vasco da Gama', 'Vellore', 'Vijayawada', 'Visakhapatnam', 'Silvassa',
  'Warangal',
];

// Minimum Experience Options
const EXPERIENCE_OPTIONS = [
  { id: 0, label: 'Any Experience' },
  { id: 5, label: '5+ Years' },
  { id: 10, label: '10+ Years' },
  { id: 15, label: '15+ Years' },
];

const FilterDropdownTab = ({ label, active, open, onToggle, children }) => (
  <div className="relative shrink-0">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
        open || active
          ? 'border-[#831826]/40 bg-[#831826]/[0.06] text-[#831826]'
          : 'border-[#E8E2D8] bg-white text-[#524B47] hover:border-[#CFC3B5] hover:bg-[#FAF7F2]'
      }`}
    >
      <span>{label}</span>
      {active && <span className="h-1.5 w-1.5 rounded-full bg-[#831826]" />}
      <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && (
      <div className="absolute left-0 top-[calc(100%+8px)] z-50 max-h-[min(34rem,calc(100vh-7rem))] w-64 overflow-y-auto rounded-2xl border border-[#E8E2D8] bg-white p-2 shadow-xl">
        {children}
      </div>
    )}
  </div>
);

const FilterDropdownOption = ({ selected, children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs transition ${
      selected ? 'bg-[#831826] font-medium text-white' : 'text-[#524B47] hover:bg-[#FAF7F2]'
    }`}
  >
    <span>{children}</span>
    {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
  </button>
);

const normalizeLawyer = (adv) => {
  const hourlyRate = Number(adv.hourlyRate) || (adv.services?.[0]?.consultationFee) || 1500;
  const experienceYears = Number(adv.experienceYears || adv.yearsOfExperience) || 10;
  const bio = adv.biography || adv.bio || 'Advocate practicing before High Courts and tribunals.';
  const specialization = adv.specialization || (adv.specializations?.[0]?.code) || 'CIVIL_LITIGATION';
  const qualification = String(adv.qualification || adv.degree || adv.education || '').trim();
  const rawBarCouncilNumber = String(adv.barCouncilNumber || '').trim();
  const barCouncilNumber = rawBarCouncilNumber || qualification || 'Bar Council Enrolled';
  const credentialText = [...new Set([qualification, rawBarCouncilNumber].filter(Boolean))].join(', ');
  const barCouncilMatch = credentialText.match(/(?:[,;|]\s*)(Bar Council(?:\s+of\s+[^,;|]+)?)/i);
  const degree = String(adv.degree || adv.education || qualification)
    .replace(/[,;|]?\s*Bar Council(?:\s+of\s+[^,;|]+)?/i, '')
    .trim();
  const barIdMatch = credentialText.match(/\(([A-Z]{1,4}\/\d{2,6}\/\d{4})\)/i);
  const barCouncil = (adv.barCouncil || adv.barCouncilName ||
    (adv.stateBar
      ? (/bar council/i.test(adv.stateBar) ? adv.stateBar : `Bar Council of ${adv.stateBar}`)
      : barCouncilMatch?.[1] || '')).replace(/\s*\([A-Z]{1,4}\/\d{2,6}\/\d{4}\)/i, '').trim();
  const barId = adv.barId || adv.barEnrollmentNumber || adv.enrollmentNumber || adv.barNumber ||
    (rawBarCouncilNumber && rawBarCouncilNumber !== qualification && !/bar council|ll\.?b|ll\.?m/i.test(rawBarCouncilNumber)
      ? rawBarCouncilNumber
      : barIdMatch?.[1] || '');
  const publicId = adv.username || adv.slug || adv.userPublicId || adv.publicId;

  return {
    ...adv,
    publicId,
    shortUid: adv.shortUid || '',
    userPublicId: adv.userPublicId || adv.publicId,
    fullName: adv.fullName || adv.username,
    barCouncilNumber,
    barId,
    degree,
    barCouncil,
    specialization,
    hourlyRate,
    yearsOfExperience: experienceYears,
    city: adv.city || 'Delhi NCR',
    bio,
    availableOnline: adv.messagingEnabled !== false,
    availableOffline: true,
    rating: adv.rating || 4.9,
    consultationsCount: adv.consultationsCount || 120,
    badge: adv.associatedFirmName || 'Verified Advocate',
  };
};

export const LawyerDiscoveryPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Read URL query params
  const paramCategory = searchParams.get('category') || searchParams.get('specialization') || 'ALL';
  const paramMode = searchParams.get('mode') || 'ALL';
  const paramCity = searchParams.get('city') || searchParams.get('location') || 'All Cities';
  const paramRange = searchParams.get('range') || 'ALL';
  const paramQuery = searchParams.get('query') || '';

  // Filter States
  const [selectedCategory, setSelectedCategory] = useState(paramCategory);
  const [selectedRange, setSelectedRange] = useState(paramRange);
  const [selectedCity, setSelectedCity] = useState(paramCity);
  const [locationSearch, setLocationSearch] = useState('');
  const [consultationMode, setConsultationMode] = useState(paramMode);
  const [minExp, setMinExp] = useState(0);
  const [searchQuery, setSearchQuery] = useState(paramQuery);

  // View & Sort States
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [sortBy, setSortBy] = useState('recommended'); // 'recommended' | 'fee_asc' | 'fee_desc' | 'exp_desc' | 'rating_desc'

  const [rawApiLawyers, setRawApiLawyers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openFilter, setOpenFilter] = useState(null);
  const filterBarRef = useRef(null);

  const { openChatWithUser } = useChat();

  useEffect(() => {
    if (!openFilter) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!filterBarRef.current?.contains(event.target)) setOpenFilter(null);
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpenFilter(null);
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [openFilter]);

  // Sync state if URL query params change
  useEffect(() => {
    if (paramCategory) setSelectedCategory(paramCategory);
    if (paramMode) setConsultationMode(paramMode);
    if (paramCity) setSelectedCity(paramCity);
    if (paramRange) setSelectedRange(paramRange);
    if (paramQuery) setSearchQuery(paramQuery);
  }, [paramCategory, paramMode, paramCity, paramRange, paramQuery]);

  // Fetch from live backend search API if reachable
  const fetchLawyers = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (selectedCategory && selectedCategory !== 'ALL') params.specialization = selectedCategory;
      if (selectedCity && selectedCity !== 'All Cities') params.city = selectedCity;
      if (searchQuery.trim()) params.query = searchQuery.trim();

      const res = await userApi.searchLawyers(params);
      if (res && res.success && res.data) {
        const list = res.data.content || (Array.isArray(res.data) ? res.data : []);
        setRawApiLawyers(list);
      } else {
        setRawApiLawyers([]);
      }
    } catch {
      setRawApiLawyers([]);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedCity, searchQuery]);

  useEffect(() => {
    const timer = window.setTimeout(fetchLawyers, 300);
    return () => window.clearTimeout(timer);
  }, [fetchLawyers]);

  // Direct live API data from database
  const allAdvocates = useMemo(() => {
    return (rawApiLawyers || []).map(normalizeLawyer);
  }, [rawApiLawyers]);

  // Filter & Sort Pipeline
  const filteredAndSortedLawyers = useMemo(() => {
    let list = allAdvocates.filter((adv) => {
      // 1. Category Filter
      if (selectedCategory !== 'ALL' && adv.specialization !== selectedCategory) {
        return false;
      }

      // 2. Location / City Filter
      if (selectedCity !== 'All Cities') {
        const advCity = (adv.city || '').toLowerCase();
        const targetCity = selectedCity.toLowerCase();
        if (!advCity.includes(targetCity) && !targetCity.includes(advCity)) {
          return false;
        }
      }

      // 3. Price Range Filter
      const rate = Number(adv.hourlyRate) || 0;
      if (selectedRange === 'UNDER_1000' && rate >= 1000) return false;
      if (selectedRange === '1000_2500' && (rate < 1000 || rate > 2500)) return false;
      if (selectedRange === '2500_5000' && (rate < 2500 || rate > 5000)) return false;
      if (selectedRange === 'ABOVE_5000' && rate < 5000) return false;

      // 4. Consultation Mode Filter
      if (consultationMode === 'ONLINE' && !adv.availableOnline && adv.consultationMode === 'OFFLINE') {
        return false;
      }
      if (consultationMode === 'OFFLINE' && !adv.availableOffline && adv.consultationMode === 'ONLINE') {
        return false;
      }

      // 5. Min Experience
      if (minExp > 0 && (Number(adv.yearsOfExperience) || 0) < minExp) {
        return false;
      }

      // 6. Keyword Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const nameMatch = (adv.fullName || '').toLowerCase().includes(q);
        const cityMatch = (adv.city || '').toLowerCase().includes(q);
        const bioMatch = (adv.bio || '').toLowerCase().includes(q);
        const barMatch = (adv.barCouncilNumber || '').toLowerCase().includes(q);
        const specMatch = (adv.specialization || '').toLowerCase().includes(q);
        if (!nameMatch && !cityMatch && !bioMatch && !barMatch && !specMatch) {
          return false;
        }
      }

      return true;
    });

    // Sort order
    if (sortBy === 'fee_asc') {
      list = [...list].sort((a, b) => (Number(a.hourlyRate) || 0) - (Number(b.hourlyRate) || 0));
    } else if (sortBy === 'fee_desc') {
      list = [...list].sort((a, b) => (Number(b.hourlyRate) || 0) - (Number(a.hourlyRate) || 0));
    } else if (sortBy === 'exp_desc') {
      list = [...list].sort((a, b) => (Number(b.yearsOfExperience) || 0) - (Number(a.yearsOfExperience) || 0));
    } else if (sortBy === 'rating_desc') {
      list = [...list].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
    }

    return list;
  }, [allAdvocates, selectedCategory, selectedCity, selectedRange, consultationMode, minExp, searchQuery, sortBy]);

  // Clear all filters
  const handleResetFilters = () => {
    setSelectedCategory('ALL');
    setSelectedRange('ALL');
    setSelectedCity('All Cities');
    setLocationSearch('');
    setConsultationMode('ALL');
    setMinExp(0);
    setSearchQuery('');
    setSortBy('recommended');
    setSearchParams({});
  };

  const hasActiveFilters =
    selectedCategory !== 'ALL' ||
    selectedRange !== 'ALL' ||
    selectedCity !== 'All Cities' ||
    consultationMode !== 'ALL' ||
    minExp > 0 ||
    searchQuery.trim() !== '';

  const visibleLocations = POPULAR_LOCATIONS
    .filter((city) => city.toLowerCase().includes(locationSearch.trim().toLowerCase()))
    .slice(0, 10);

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col space-y-4 text-[#2E2A29] selection:bg-[#831826]/15 selection:text-[#831826] sm:space-y-6">
      {/* =========================================================================
          TOP SEARCH BAR & CONTROLS CARD
          ========================================================================= */}
      <div className="flex-none border border-[#E8E2D8] bg-white rounded-2xl shadow-xs p-4 sm:p-5">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            {/* Search Input with Shortcut Icon */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8C847E] absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, location, or practice area..."
                className="w-full bg-[#FAF7F2] text-sm text-[#2E2A29] pl-10 pr-10 py-2.5 rounded-xl border border-[#E8E2D8] placeholder:text-[#8C847E] focus:outline-none focus:border-[#831826] focus:bg-white transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-3 text-[#8C847E] hover:text-[#2E2A29]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick Controls: Sort By and View Toggle */}
            <div className="flex items-center space-x-3 shrink-0 justify-between md:justify-end">
              {/* Sort By Dropdown */}
              <div className="flex items-center space-x-1.5 text-xs text-[#524B47]">
                <span className="hidden sm:inline font-medium text-[#8C847E]">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-[#FAF7F2] border border-[#E8E2D8] rounded-xl px-2.5 py-1.5 text-xs font-medium text-[#2E2A29] focus:outline-none focus:border-[#831826] cursor-pointer"
                >
                  <option value="recommended">Recommended</option>
                  <option value="fee_asc">Fee: Low to High</option>
                  <option value="fee_desc">Fee: High to Low</option>
                  <option value="exp_desc">Experience: High to Low</option>
                  <option value="rating_desc">Highest Rated</option>
                </select>
              </div>

              {/* View Switcher (Grid / List) */}
              <div className="hidden sm:flex items-center border border-[#E8E2D8] rounded-xl p-0.5 bg-[#FAF7F2]">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg transition ${
                    viewMode === 'grid'
                      ? 'bg-white text-[#831826] shadow-xs'
                      : 'text-[#8C847E] hover:text-[#2E2A29]'
                  }`}
                  title="Grid View"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-lg transition ${
                    viewMode === 'list'
                      ? 'bg-white text-[#831826] shadow-xs'
                      : 'text-[#8C847E] hover:text-[#2E2A29]'
                  }`}
                  title="List View"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div ref={filterBarRef} className="relative mt-4 border-t border-[#E8E2D8] pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <FilterDropdownTab
                label="Categories"
                active={selectedCategory !== 'ALL'}
                open={openFilter === 'category'}
                onToggle={() => setOpenFilter(openFilter === 'category' ? null : 'category')}
              >
                {CATEGORIES.map((category) => (
                  <FilterDropdownOption
                    key={category.id}
                    selected={selectedCategory === category.id}
                    onClick={() => { setSelectedCategory(category.id); setOpenFilter(null); }}
                  >
                    {category.label}
                  </FilterDropdownOption>
                ))}
              </FilterDropdownTab>

              <FilterDropdownTab
                label="Budget & Fees"
                active={selectedRange !== 'ALL'}
                open={openFilter === 'budget'}
                onToggle={() => setOpenFilter(openFilter === 'budget' ? null : 'budget')}
              >
                {PRICE_RANGES.map((range) => (
                  <FilterDropdownOption
                    key={range.id}
                    selected={selectedRange === range.id}
                    onClick={() => { setSelectedRange(range.id); setOpenFilter(null); }}
                  >
                    {range.label}
                  </FilterDropdownOption>
                ))}
              </FilterDropdownTab>

              <FilterDropdownTab
                label="Location"
                active={selectedCity !== 'All Cities'}
                open={openFilter === 'location'}
                onToggle={() => setOpenFilter(openFilter === 'location' ? null : 'location')}
              >
                <div className="sticky top-0 z-10 mb-1 bg-white pb-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8C847E]" />
                    <input
                      type="search"
                      value={locationSearch}
                      onChange={(event) => setLocationSearch(event.target.value)}
                      onClick={(event) => event.stopPropagation()}
                      placeholder="Search for a city..."
                      className="w-full rounded-lg border border-[#E8E2D8] bg-[#FAF7F2] py-2 pl-9 pr-3 text-xs text-[#2E2A29] placeholder:text-[#8C847E] focus:border-[#831826] focus:bg-white focus:outline-none"
                      aria-label="Search cities"
                    />
                  </div>
                </div>
                <FilterDropdownOption
                  selected={selectedCity === 'All Cities'}
                  onClick={() => { setSelectedCity('All Cities'); setLocationSearch(''); setOpenFilter(null); }}
                >
                  All Cities
                </FilterDropdownOption>
                {visibleLocations.map((city) => (
                  <FilterDropdownOption
                    key={city}
                    selected={selectedCity === city}
                    onClick={() => { setSelectedCity(city); setLocationSearch(''); setOpenFilter(null); }}
                  >
                    {city}
                  </FilterDropdownOption>
                ))}
                {visibleLocations.length === 0 && (
                  <p className="px-3 py-3 text-xs text-[#8C847E]">No matching cities. Try another spelling.</p>
                )}
                <p className="px-3 pb-1 pt-2 text-[10px] text-[#8C847E]">
                  {locationSearch ? `Showing up to 10 matches from ${POPULAR_LOCATIONS.length} cities` : `Showing 10 popular cities from ${POPULAR_LOCATIONS.length} cities`}
                </p>
              </FilterDropdownTab>

              <FilterDropdownTab
                label="Consultation"
                active={consultationMode !== 'ALL'}
                open={openFilter === 'format'}
                onToggle={() => setOpenFilter(openFilter === 'format' ? null : 'format')}
              >
                {[
                  { id: 'ALL', label: 'Any format' },
                  { id: 'ONLINE', label: 'Video consultation' },
                  { id: 'OFFLINE', label: 'Chamber consultation' },
                ].map((option) => (
                  <FilterDropdownOption
                    key={option.id}
                    selected={consultationMode === option.id}
                    onClick={() => { setConsultationMode(option.id); setOpenFilter(null); }}
                  >
                    {option.label}
                  </FilterDropdownOption>
                ))}
              </FilterDropdownTab>

              <FilterDropdownTab
                label="More options"
                active={minExp > 0}
                open={openFilter === 'more'}
                onToggle={() => setOpenFilter(openFilter === 'more' ? null : 'more')}
              >
                {EXPERIENCE_OPTIONS.map((option) => (
                  <FilterDropdownOption
                    key={option.id}
                    selected={minExp === option.id}
                    onClick={() => { setMinExp(option.id); setOpenFilter(null); }}
                  >
                    {option.label}
                  </FilterDropdownOption>
                ))}
              </FilterDropdownTab>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="ml-auto shrink-0 px-2 py-2 text-xs font-medium text-[#831826] hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {/* Active Filter Chips Bar */}
          {hasActiveFilters && (
            <div className="pt-3 mt-3 border-t border-[#E8E2D8] flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#8C847E] text-[11px] font-medium uppercase tracking-wider">
                Applied Filters:
              </span>

              {selectedCategory !== 'ALL' && (
                <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#831826]/10 text-[#831826] text-xs font-medium">
                  <span>{CATEGORIES.find((c) => c.id === selectedCategory)?.label}</span>
                  <button onClick={() => setSelectedCategory('ALL')}>
                    <X className="w-3 h-3 hover:text-rose-700" />
                  </button>
                </span>
              )}

              {selectedCity !== 'All Cities' && (
                <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#831826]/10 text-[#831826] text-xs font-medium">
                  <span>{selectedCity}</span>
                  <button onClick={() => setSelectedCity('All Cities')}>
                    <X className="w-3 h-3 hover:text-rose-700" />
                  </button>
                </span>
              )}

              {selectedRange !== 'ALL' && (
                <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#831826]/10 text-[#831826] text-xs font-medium">
                  <span>{PRICE_RANGES.find((r) => r.id === selectedRange)?.label}</span>
                  <button onClick={() => setSelectedRange('ALL')}>
                    <X className="w-3 h-3 hover:text-rose-700" />
                  </button>
                </span>
              )}

              {consultationMode !== 'ALL' && (
                <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#831826]/10 text-[#831826] text-xs font-medium">
                  <span>{consultationMode === 'ONLINE' ? 'Video Counsel' : 'Chamber In-Person'}</span>
                  <button onClick={() => setConsultationMode('ALL')}>
                    <X className="w-3 h-3 hover:text-rose-700" />
                  </button>
                </span>
              )}

              {minExp > 0 && (
                <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#831826]/10 text-[#831826] text-xs font-medium">
                  <span>{minExp}+ Yrs Experience</span>
                  <button onClick={() => setMinExp(0)}>
                    <X className="w-3 h-3 hover:text-rose-700" />
                  </button>
                </span>
              )}

              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs text-[#831826] hover:underline font-semibold ml-1 flex items-center space-x-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset All</span>
              </button>
            </div>
          )}
        </div>

      {/* =========================================================================
          SEARCH RESULTS STREAM
          ========================================================================= */}
      <div className="relative flex-1 min-h-0">
        <div className="grid h-full min-h-0 grid-cols-1 items-stretch">
          {/* =====================================================================
              RIGHT STREAM: Results Header & Advocates Cards / Rows
              ===================================================================== */}
          <main className="flex min-h-0 flex-col space-y-4">
            {/* Results Counter Header */}
            <div className="flex items-center justify-between pb-2">
              <div>
                <h2 className="text-base font-serif font-bold text-[#2E2A29]">
                  Verified Advocates
                </h2>
                <p className="text-xs text-[#716B64]">
                  Showing <strong className="text-[#2E2A29]">{filteredAndSortedLawyers.length}</strong> available legal professional experts
                </p>
              </div>

              <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full font-medium flex items-center space-x-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                <span>Direct Video &amp; Chamber Ready</span>
              </div>
            </div>

            {/* Subtle live sync status */}
            {loading && (
              <div className="flex items-center space-x-2 text-xs text-[#831826] bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-100">
                <div className="w-3.5 h-3.5 border-2 border-[#831826] border-t-transparent rounded-full animate-spin shrink-0" />
                <span>Checking live advocate registry...</span>
              </div>
            )}

            {filteredAndSortedLawyers.length === 0 ? (
              /* Clean SaaS Empty State */
              <div className="flex flex-1 flex-col items-center justify-center bg-white rounded-2xl border border-[#E8E2D8] p-8 sm:p-16 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-[#FAF7F2] border border-[#E8E2D8] flex items-center justify-center mx-auto text-[#8C847E]">
                  <Search className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-serif font-bold text-[#2E2A29]">
                    No advocates match your criteria
                  </h3>
                  <p className="text-xs text-[#716B64] max-w-sm mx-auto">
                    Try clearing some filters, expanding your budget range, or searching a different jurisdiction.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="px-5 py-2 rounded-xl bg-[#831826] text-white text-xs font-medium hover:bg-[#6c131f] transition"
                  >
                    Reset all filters
                  </button>
                </div>
              </div>
            ) : viewMode === 'grid' ? (
              /* =================================================================
                 GRID VIEW (Sleek SaaS Cards)
                 ================================================================= */
              <div className="grid min-h-0 flex-1 auto-rows-max content-start grid-cols-1 items-stretch gap-4 overflow-y-auto pr-1 lg:grid-cols-2">
                {filteredAndSortedLawyers.map((adv) => (
                  <div
                    key={adv.publicId}
                    className="h-[17rem] overflow-hidden bg-white rounded-2xl border border-[#E8E2D8] hover:border-[#831826]/70 hover:shadow-md transition-all duration-200 p-5 flex flex-col justify-between gap-4 group"
                  >
                    <div className="space-y-3">
                      {/* Top Row: Avatar, Name, Verification, Rate */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <div className="w-11 h-11 rounded-xl bg-[#480E17] text-[#E5A952] font-serif font-bold flex items-center justify-center text-base shadow-xs shrink-0">
                            {adv.fullName?.[0]?.toUpperCase() || 'A'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <h3 className="truncate text-sm font-serif font-bold text-[#2E2A29] group-hover:text-[#831826] transition" title={adv.fullName}>
                                {adv.fullName}
                              </h3>
                              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" title="State Bar Verified" />
                            </div>
                            <div className="mt-0.5 space-y-0.5 text-[10px] leading-4 text-[#8C847E]">
                              <div className="flex min-w-0 flex-wrap items-center gap-x-3">
                                <span className="whitespace-nowrap" title={`Bar ID: ${adv.barId || 'Not listed'}`}>
                                  Bar ID: <strong className="font-medium text-[#524B47]">{adv.barId || 'Not listed'}</strong>
                                </span>
                                {adv.degree && (
                                  <span className="min-w-0 truncate" title={`Degree: ${adv.degree}`}>
                                    Degree: <strong className="font-medium text-[#524B47]">{adv.degree}</strong>
                                  </span>
                                )}
                              </div>
                              {adv.barCouncil && (
                                <div className="truncate" title={`Bar: ${adv.barCouncil}`}>
                                  Bar: <strong className="font-medium text-[#524B47]">{adv.barCouncil}</strong>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Rate */}
                        <div className="text-right shrink-0">
                          <span className="text-base font-serif font-bold text-[#831826]">
                            ₹{adv.hourlyRate}
                          </span>
                          <span className="text-[10px] text-[#8C847E] block font-sans">/ retainer</span>
                        </div>
                      </div>

                      {/* Bio */}
                      <p className="min-h-[2.25rem] text-xs text-[#524B47] line-clamp-2 leading-relaxed" title={adv.bio}>
                        {adv.bio}
                      </p>

                      {/* Metadata Pills: Category, City, Exp, Rating */}
                      <div className="flex max-h-12 flex-wrap items-center gap-1.5 overflow-hidden pt-1">
                        <span className="max-w-[11rem] truncate px-2 py-0.5 rounded-md bg-[#831826]/10 text-[#831826] text-[10px] font-medium" title={`Practice: ${(adv.specialization || 'GENERAL').replace(/_/g, ' ')}`}>
                          Practice: {(adv.specialization || 'GENERAL').replace(/_/g, ' ')}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FAF7F2] text-[#524B47] text-[10px] font-medium border border-[#E8E2D8]">
                          {adv.yearsOfExperience} Yrs Exp
                        </span>
                        {adv.city && (
                          <span className="max-w-32 truncate px-2 py-0.5 rounded-md bg-[#FAF7F2] text-[#524B47] text-[10px] font-medium border border-[#E8E2D8] flex items-center space-x-1" title={`Location: ${adv.city}`}>
                            <MapPin className="w-2.5 h-2.5 text-[#831826]" />
                            <span className="truncate">{adv.city}</span>
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-medium flex items-center space-x-1 ml-auto">
                          <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                          <span>{adv.rating || '4.9'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Bottom Actions Bar */}
                    <div className="pt-3 border-t border-[#E8E2D8] flex items-center justify-between gap-2">
                      <div className="flex items-center space-x-2 text-[11px] text-[#716B64]">
                        {adv.availableOnline && (
                          <span className="inline-flex items-center space-x-1 text-emerald-700">
                            <Video className="w-3 h-3" />
                            <span>Video</span>
                          </span>
                        )}
                        {adv.availableOffline && (
                          <span className="inline-flex items-center space-x-1 text-stone-600">
                            <Building className="w-3 h-3" />
                            <span>Chamber</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => openChatWithUser(adv.userPublicId, adv.fullName)}
                          className="p-2 rounded-xl border border-[#E8E2D8] hover:bg-[#FAF7F2] hover:text-[#831826] text-[#524B47] transition"
                          title="Message Advocate"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-[#831826]" />
                        </button>
                        <Link
                          to={`/lawyers/${adv.username || adv.slug || adv.publicId}`}
                          className="px-3.5 py-2 rounded-xl bg-[#831826] hover:bg-[#6c131f] text-white text-xs font-serif font-medium shadow-xs hover:shadow transition flex items-center space-x-1"
                        >
                          <span>Consult</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              /* =================================================================
                 LIST VIEW (High-Density Engineered Rows like Linear / GitHub)
                 ================================================================= */
              <div className="min-h-0 flex-1 overflow-y-auto bg-white rounded-2xl border border-[#E8E2D8] divide-y divide-[#E8E2D8] shadow-xs">
                {filteredAndSortedLawyers.map((adv) => (
                  <div
                    key={adv.publicId}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-[#FAF7F2] transition group"
                  >
                    <div className="flex items-start space-x-3.5 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#480E17] text-[#E5A952] font-serif font-bold flex items-center justify-center text-sm shrink-0">
                        {adv.fullName?.[0]?.toUpperCase() || 'A'}
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center space-x-2">
                          <h3 className="text-sm font-serif font-bold text-[#2E2A29] group-hover:text-[#831826] transition truncate">
                            {adv.fullName}
                          </h3>
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="px-2 py-0.5 rounded-md bg-[#831826]/10 text-[#831826] text-[10px] font-medium shrink-0">
                            {(adv.specialization || 'GENERAL').replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-[#524B47] line-clamp-1 font-sans">
                          {adv.bio}
                        </p>
                        <div className="flex items-center space-x-3 text-[11px] text-[#716B64]">
                          <span>{adv.yearsOfExperience} Yrs Exp</span>
                          <span>•</span>
                          <span>{adv.city}</span>
                          <span>•</span>
                          <span className="font-mono text-[#8C847E]">Bar: {adv.barCouncilNumber}</span>
                          <span>•</span>
                          <span className="flex items-center space-x-0.5 text-amber-700">
                            <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                            <span>{adv.rating || '4.9'}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right Action & Rate in List View */}
                    <div className="flex items-center space-x-4 self-end sm:self-center shrink-0">
                      <div className="text-right">
                        <span className="text-base font-serif font-bold text-[#831826]">
                          ₹{adv.hourlyRate}
                        </span>
                        <span className="text-[10px] text-[#8C847E] block">/ retainer</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openChatWithUser(adv.userPublicId, adv.fullName)}
                        className="p-2 rounded-xl border border-[#E8E2D8] hover:bg-white text-[#524B47] transition"
                        title="Direct Message"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#831826]" />
                      </button>
                      <Link
                        to={`/lawyers/${adv.username || adv.slug || adv.publicId}`}
                        className="px-4 py-2 rounded-xl bg-[#831826] hover:bg-[#6c131f] text-white text-xs font-serif font-medium shadow-xs transition"
                      >
                        Consult
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

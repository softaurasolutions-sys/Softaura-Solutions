import { useEffect, useState } from 'react';
import { APIProvider, Map, AdvancedMarker, Pin, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { Search, MapPin, AlertCircle, Star, ExternalLink, Loader2, ChevronRight, Info, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// API Key Logic
const API_KEY = (
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  ''
).trim().replace(/^["']|["']$/g, '');
const hasValidKey = Boolean(API_KEY) && API_KEY !== 'YOUR_API_KEY' && API_KEY.length > 10;

// Types
interface Business {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
  rating?: number;
  userRatingCount?: number;
  reviews?: google.maps.places.Review[];
  flaggedReviews?: google.maps.places.Review[];
  internationalPhoneNumber?: string;
}

// Components
const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L0 24l6.335-1.662c1.72.94 3.659 1.439 5.634 1.439h.005c6.558 0 11.892-5.335 11.897-11.893a11.821 11.821 0 00-3.48-8.413z" fill="currentColor"/>
  </svg>
);

// Helper for "Recent" detection
const isReviewRecent = (review: google.maps.places.Review): boolean => {
  // If we have a publishTime, use it (Google Places API New)
  if (review.publishTime) {
    const now = new Date().getTime();
    const reviewDate = review.publishTime.getTime();
    const ninetyDays = 90 * 24 * 60 * 60 * 1000;
    return (now - reviewDate) < ninetyDays;
  }
  
  // Fallback to text description parsing
  const desc = review.relativePublishTimeDescription?.toLowerCase() || '';
  if (desc.includes('year')) return false;
  if (desc.includes('month')) {
    const match = desc.match(/(\d+)/);
    if (match) {
      const months = parseInt(match[0], 10);
      return months <= 3;
    }
    return true; 
  }
  return true; // "a week ago", "2 days ago", etc.
};

// Components
const SplashScreen = () => (
  <div className="flex flex-col items-center justify-center h-screen bg-zinc-50 font-sans p-6 text-zinc-900 leading-normal">
    <div className="max-w-lg w-full bg-white border border-zinc-200 p-8 shadow-2xl rounded-2xl">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 bg-red-600 rounded-xl">
          <MapPin className="w-6 h-6 text-white" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight">RepuScan UK Setup</h2>
      </div>
      
      <div className="space-y-6 text-zinc-600">
        <p className="text-sm">To identify UK businesses needing reputation support, a Google Maps API Key with **Places API** enabled is required.</p>
        
        <div className="space-y-4">
          <div className="flex gap-4 p-4 bg-zinc-50 rounded-xl border border-zinc-100">
            <span className="flex-shrink-0 w-8 h-8 rounded-full bg-white border border-zinc-200 shadow-sm flex items-center justify-center text-sm font-bold text-zinc-900">1</span>
            <div>
               <a href="https://console.cloud.google.com/google/maps-apis/start" target="_blank" rel="noopener" className="text-red-600 font-semibold hover:underline decoration-red-200 underline-offset-4">
                Get an API Key
              </a>
              <p className="text-xs opacity-70 mt-1">Make sure you have an active billing account and the Places API is enabled.</p>
            </div>
          </div>
          
          <div className="flex gap-4 p-4 bg-zinc-50 rounded-xl border border-zinc-100">
            <span className="flex-shrink-0 w-8 h-8 rounded-full bg-white border border-zinc-200 shadow-sm flex items-center justify-center text-sm font-bold text-zinc-900">2</span>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-widest text-zinc-400">Settings inside AI Studio:</p>
              <ul className="text-xs space-y-2 text-zinc-600">
                <li className="flex items-center gap-2 font-mono">
                  <div className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                  Settings → Secrets
                </li>
                <li className="flex items-center gap-2 font-mono">
                  <div className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                  Add <b>GOOGLE_MAPS_PLATFORM_KEY</b>
                </li>
                <li className="flex items-center gap-2 font-mono italic">
                  <div className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                  Enter your key and save
                </li>
              </ul>
            </div>
          </div>
        </div>
        
        <div className="flex gap-3 items-start p-3 bg-blue-50 text-blue-700 rounded-lg text-xs leading-relaxed">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <p>The app will automatically detect your key and rebuild the dashboard. No page refresh is necessary.</p>
        </div>
      </div>
    </div>
  </div>
);

export default function App() {
  const [query, setQuery] = useState('Plumbers');
  const [location, setLocation] = useState('Manchester');
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [copied, setCopied] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    });
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  const exportToCSV = () => {
    if (businesses.length === 0) return;
    
    const headers = ['Name', 'Address', 'Phone', 'Rating', 'Total Reviews', 'Recent Negative Reviews'];
    const rows = businesses.map(b => [
      `"${b.displayName.replace(/"/g, '""')}"`,
      `"${b.formattedAddress.replace(/"/g, '""')}"`,
      `"${b.internationalPhoneNumber || 'N/A'}"`,
      b.rating || 'N/A',
      b.userRatingCount || 0,
      b.flaggedReviews?.length || 0
    ]);
    
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `repuscan-leads-${location.toLowerCase().replace(/\s+/g, '-')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyLeadInfo = () => {
    if (!selectedBusiness) return;
    const text = `
Business: ${selectedBusiness.displayName}
Address: ${selectedBusiness.formattedAddress}
Phone: ${selectedBusiness.internationalPhoneNumber || 'N/A'}
Rating: ${selectedBusiness.rating} (${selectedBusiness.userRatingCount} reviews)
Recent Critical Reviews: ${selectedBusiness.flaggedReviews?.length || 0}
    `.trim();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!hasValidKey) return <SplashScreen />;

  return (
    <APIProvider apiKey={API_KEY} version="weekly">
      <div className="flex h-screen bg-[#E4E3E0] text-[#141414] font-sans overflow-hidden">
        {/* Sidebar Container */}
        <aside className="w-[450px] flex flex-col border-r border-[#141414] bg-white z-10 shadow-2xl relative">
          <div className="p-8 border-b border-[#141414]">
            <header className="mb-8">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="px-2 py-0.5 bg-red-100 text-red-600 rounded text-[10px] font-mono font-black uppercase tracking-widest">Target Mode</div>
                  <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
                </div>
                {deferredPrompt && (
                  <button 
                    onClick={handleInstallClick}
                    className="flex items-center gap-1.5 px-3 py-1 bg-red-600 text-white rounded-full text-[10px] font-mono font-bold uppercase tracking-tight hover:bg-red-700 transition-colors animate-bounce shadow-lg"
                  >
                    <Download className="w-3 h-3" />
                    Install App
                  </button>
                )}
              </div>
              <h1 className="text-4xl font-serif italic tracking-tight font-light">RepuScan UK</h1>
              <p className="text-[11px] font-mono opacity-40 mt-1 uppercase tracking-[0.15em] font-medium leading-relaxed">
                Scan Google Maps for local businesses<br/>receiving critical recent feedback.
              </p>
            </header>

            <form 
              onSubmit={(e) => e.preventDefault()}
              className="space-y-4"
            >
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 transition-opacity group-focus-within:opacity-100" />
                <input
                  type="text"
                  placeholder="Business Category"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl pl-11 pr-4 py-3.5 text-sm focus:outline-none focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 transition-all font-mono placeholder:opacity-30"
                />
              </div>
              <div className="relative group">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30 transition-opacity group-focus-within:opacity-100 text-red-500" />
                <input
                  type="text"
                  placeholder="City or Town (UK)"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full bg-zinc-50 border border-zinc-200 rounded-xl pl-11 pr-4 py-3.5 text-sm focus:outline-none focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900 transition-all font-mono placeholder:opacity-30"
                />
              </div>
            </form>
          </div>

          {error && (
            <div className="mx-8 mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex gap-3 text-red-600">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <div className="text-xs font-mono">
                <p className="font-bold uppercase tracking-tight mb-1">Search Error</p>
                <p className="opacity-80 leading-relaxed mb-3">{error}</p>
                <div className="space-y-2 pt-2 border-t border-red-100">
                  <p className="font-bold uppercase tracking-tighter opacity-40">Troubleshooting Checklist:</p>
                  <ul className="space-y-1 opacity-70 italic">
                    <li>1. Enable <b>Places API (New)</b> in Google Cloud Console.</li>
                    <li>2. Ensure <b>Billing</b> is linked to your project.</li>
                    <li>3. Verify key restricted access (Allow 127.0.0.1 or AI Studio domains).</li>
                  </ul>
                  <a 
                    href="https://console.cloud.google.com/google/maps-apis/api-list" 
                    target="_blank" 
                    rel="noreferrer"
                    className="inline-block mt-2 font-bold underline decoration-red-200"
                  >
                    Check API Status →
                  </a>
                </div>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <AnimatePresence mode="wait">
              {loading ? (
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }} 
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center p-20 gap-6"
                >
                  <div className="relative">
                    <Loader2 className="w-12 h-12 animate-spin text-zinc-200" />
                    <Search className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 opacity-50" />
                  </div>
                  <div className="text-center">
                    <span className="text-[10px] font-mono uppercase tracking-[0.3em] opacity-40 font-bold block mb-1">Grid Scanning</span>
                    <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-red-500 font-bold">Location: {location}</span>
                  </div>
                </motion.div>
              ) : businesses.length > 0 ? (
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }}
                  className="p-6 divide-y divide-zinc-100"
                >
                  <div className="flex justify-between items-center px-2 mb-6">
                    <div className="flex items-center gap-4">
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-40 font-black italic">Found ({businesses.length})</span>
                      <button 
                        onClick={exportToCSV}
                        className="flex items-center gap-1.5 px-2 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-600 rounded text-[9px] font-mono font-bold uppercase tracking-wider transition-colors border border-zinc-200"
                        title="Export to CSV"
                      >
                        <Download className="w-3 h-3" />
                        Export
                      </button>
                    </div>
                    <div className="px-2 py-1 bg-red-50 rounded border border-red-100">
                      <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-red-600 font-black">
                        Critical: {businesses.filter(b => (b.flaggedReviews?.length || 0) > 0).length}
                      </span>
                    </div>
                  </div>
                  {businesses.map((business) => {
                    const isFlagged = (business.flaggedReviews?.length || 0) > 0;
                    const isSelected = selectedBusiness?.id === business.id;
                    return (
                      <motion.div
                        key={business.id}
                        initial={{ x: -10, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        onClick={() => setSelectedBusiness(business)}
                        className={`group p-5 cursor-pointer transition-all border-l-2 ${
                          isSelected 
                            ? 'bg-zinc-900 border-zinc-900 text-white shadow-lg -mx-2 px-7 rounded-xl translate-x-1' 
                            : isFlagged 
                              ? 'border-red-500 hover:bg-red-50/30' 
                              : 'border-transparent hover:bg-zinc-50'
                        }`}
                      >
                        <div className="flex justify-between items-start gap-4">
                          <div className="flex-1 min-w-0">
                            <h3 className={`font-serif italic text-xl leading-tight truncate ${isSelected ? 'text-white' : 'text-zinc-800'}`}>
                              {business.displayName}
                            </h3>
                            <p className={`text-[11px] mt-1.5 truncate font-mono ${isSelected ? 'opacity-60' : 'opacity-40'}`}>
                              {business.formattedAddress}
                            </p>
                          </div>
                          {isFlagged && (
                            <AlertCircle className={`w-5 h-5 flex-shrink-0 ${isSelected ? 'text-red-400' : 'text-red-500'}`} />
                          )}
                        </div>
                        <div className="mt-5 flex items-center gap-3">
                          <div className="flex items-center gap-1.5">
                            <Star className={`w-3 h-3 ${isFlagged ? (isSelected ? 'text-red-400' : 'text-red-500') : (isSelected ? 'text-white' : 'text-zinc-400')}`} fill="currentColor" />
                            <span className="text-[11px] font-mono font-black tracking-tight">{business.rating}</span>
                          </div>
                          <span className="w-1 h-1 rounded-full bg-current opacity-20" />
                          <span className={`text-[10px] font-mono uppercase tracking-widest ${isSelected ? 'opacity-50' : 'opacity-40'}`}>
                            {business.userRatingCount} reviews
                          </span>
                          {isFlagged && (
                            <>
                              <span className="w-1 h-1 rounded-full bg-current opacity-20" />
                              <span className={`text-[10px] font-mono font-black uppercase tracking-tighter ${isSelected ? 'text-red-400' : 'text-red-600'}`}>
                                {business.flaggedReviews?.length} Recent Warnings
                              </span>
                            </>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>
              ) : (
                <div className="flex flex-col items-center justify-center p-20 grayscale opacity-20 grayscale-0">
                   <div className="w-24 h-24 bg-zinc-100 rounded-full flex items-center justify-center mb-6">
                    <Search className="w-10 h-10 text-zinc-400" />
                  </div>
                  <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-center leading-relaxed">
                    Enter category and location<br/>to start technical scanning
                  </p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </aside>

        {/* Map View */}
        <main className="flex-1 relative bg-zinc-200">
          <Map
            defaultCenter={{ lat: 52.3555, lng: -1.1743 }} // Central UK
            defaultZoom={7}
            mapId="REPU_SCAN_UK"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
            onClick={() => setSelectedBusiness(null)}
          >
            <MapController selectedBusiness={selectedBusiness} />
            <PlaceSearch 
              query={query} 
              location={location} 
              setBusinesses={setBusinesses} 
              setLoading={setLoading}
              setError={setError}
            />
            {businesses.map((b) => (
              <AdvancedMarker
                key={b.id}
                position={b.location}
                onClick={() => setSelectedBusiness(b)}
              >
                <Pin 
                  background={b.flaggedReviews?.length ? "#ef4444" : (selectedBusiness?.id === b.id ? "#000" : "#fff")} 
                  glyphColor={b.flaggedReviews?.length || selectedBusiness?.id === b.id ? "#fff" : "#18181b"}
                  borderColor="#18181b"
                  scale={selectedBusiness?.id === b.id ? 1.2 : 1}
                />
              </AdvancedMarker>
            ))}
          </Map>

          {/* Business Detail Popup (Overlay) */}
          <AnimatePresence>
            {selectedBusiness && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                className="absolute left-10 bottom-10 right-10 max-w-2xl bg-white border-2 border-[#141414] shadow-[10px_10px_0px_0px_rgba(20,20,20,1)] p-8 z-20"
              >
                <div className="flex justify-between items-start mb-8">
                  <div>
                    <h2 className="text-4xl font-serif italic mb-4 text-zinc-900 leading-none">{selectedBusiness.displayName}</h2>
                    <div className="flex items-center gap-2 text-[10px] font-mono opacity-50 uppercase tracking-widest">
                      <MapPin className="w-3 h-3 text-red-500" /> 
                      {selectedBusiness.formattedAddress}
                    </div>
                  </div>
                  <button 
                    onClick={() => setSelectedBusiness(null)}
                    className="p-2 hover:bg-zinc-100 rounded-xl transition-colors border border-transparent hover:border-zinc-200"
                  >
                    <ChevronRight className="w-6 h-6 rotate-90" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-8 border-y-2 border-[#141414] py-8 mb-8">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-40 block mb-3 border-b border-zinc-100 pb-2">Global Score</span>
                    <div className="flex items-center gap-3">
                      <span className="text-3xl font-mono font-black tracking-tighter">{selectedBusiness.rating}</span>
                      <div className="flex gap-px">
                        {[1, 2, 3, 4, 5].map(i => (
                          <Star 
                            key={i} 
                            className={`w-3 h-3 ${i <= Math.round(selectedBusiness.rating || 0) ? 'text-zinc-900' : 'text-zinc-100'}`} 
                            fill="currentColor" 
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-40 block mb-3 border-b border-zinc-100 pb-2">Sample Size</span>
                    <span className="text-3xl font-mono font-black tracking-tighter">{selectedBusiness.userRatingCount}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-red-500 block mb-3 border-b border-red-50 pb-2">Flagged Critical</span>
                    <span className="text-3xl font-mono font-black tracking-tighter text-red-500">{(selectedBusiness.flaggedReviews?.length || 0)}</span>
                  </div>
                </div>

                <div className="space-y-6 max-h-[250px] overflow-y-auto pr-4 scroll-smooth">
                  <header className="sticky top-0 bg-white z-10 pb-4">
                    <span className="text-[10px] font-mono uppercase tracking-[0.3em] opacity-40 font-black">Timeline: Critical Events</span>
                  </header>
                  {(selectedBusiness.flaggedReviews?.length || 0) > 0 ? (
                    selectedBusiness.flaggedReviews?.map((r, i) => (
                      <div key={i} className="group/review relative pl-6 border-l border-red-200 py-1 hover:border-red-500 transition-colors">
                        <div className="absolute left-[-4.5px] top-2 w-2 h-2 rounded-full bg-red-200 group-hover/review:bg-red-500 transition-colors" />
                        <div className="flex justify-between items-center mb-3">
                          <span className="text-xs font-bold font-serif italic text-zinc-800">{r.authorAttribution?.displayName}</span>
                          <div className="flex gap-0.5">
                            {[...Array(5)].map((_, j) => (
                              <Star key={j} className={`w-2 h-2 ${j < (r.rating || 0) ? 'text-red-500' : 'text-zinc-100'}`} fill="currentColor" />
                            ))}
                          </div>
                        </div>
                        <p className="text-xs text-zinc-600 leading-relaxed italic bg-zinc-50 p-4 rounded-xl border border-zinc-100">
                          "{r.text || 'No text content provided.'}"
                        </p>
                        <div className="flex items-center gap-2 mt-3">
                           <span className="text-[9px] font-mono opacity-50 uppercase tracking-[0.2em]">{r.relativePublishTimeDescription}</span>
                           <span className="w-1 h-1 rounded-full bg-zinc-200" />
                           <span className="text-[9px] font-mono text-red-500 font-bold uppercase tracking-widest">Sentiment: Critical</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="flex items-center justify-center py-10 opacity-30">
                      <p className="text-[10px] font-mono uppercase tracking-widest italic">Scanning found no critical recent reviews.</p>
                    </div>
                  )}
                </div>

                <div className="mt-10 pt-8 border-t border-zinc-100 flex flex-wrap gap-4 justify-between items-center">
                  <p className="text-[10px] font-mono opacity-30 uppercase tracking-[0.2em] max-w-[200px]">
                    Internal tool for reputation leads identification.
                  </p>
                  <div className="flex gap-3">
                    <button 
                      onClick={copyLeadInfo}
                      className={`flex items-center gap-3 px-8 py-4 rounded-xl text-xs font-mono uppercase tracking-[0.2em] font-black transition-all active:translate-y-px ${
                        copied 
                          ? 'bg-green-500 text-white shadow-[5px_5px_0px_0px_#141414]' 
                          : 'bg-zinc-100 text-zinc-900 border border-zinc-200 hover:bg-zinc-200'
                      }`}
                    >
                      {copied ? 'Copied!' : 'Copy Lead'}
                    </button>
                    {selectedBusiness.internationalPhoneNumber && (
                      <a 
                        href={`https://wa.me/${selectedBusiness.internationalPhoneNumber.replace(/\D/g, '')}`} 
                        target="_blank" 
                        rel="noreferrer"
                        className="flex items-center gap-3 bg-[#25D366] text-white px-8 py-4 rounded-xl text-xs font-mono uppercase tracking-[0.2em] font-black hover:bg-[#128C7E] transition-all hover:shadow-[5px_5px_0px_0px_#141414] active:translate-y-px"
                      >
                        WhatsApp <WhatsAppIcon className="w-4 h-4" />
                      </a>
                    )}
                    <a 
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedBusiness.displayName)}&query_place_id=${selectedBusiness.id}`} 
                      target="_blank" 
                      rel="noreferrer"
                      className="flex items-center gap-3 bg-zinc-900 text-white px-8 py-4 rounded-xl text-xs font-mono uppercase tracking-[0.2em] font-black hover:bg-zinc-800 transition-all hover:shadow-[5px_5px_0px_0px_#ef4444] active:translate-y-px"
                    >
                      View Original <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #141414; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #333; }
      `}</style>
    </APIProvider>
  );
}

function PlaceSearch({ 
  query, 
  location, 
  setBusinesses, 
  setLoading,
  setError
}: { 
  query: string; 
  location: string;
  setBusinesses: (b: Business[]) => void;
  setLoading: (l: boolean) => void;
  setError: (e: string | null) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const map = useMap();

  useEffect(() => {
    if (!placesLib || !query || !location) return;

    const fullQuery = `${query} in ${location}, UK`;
    
    setError(null);
    setLoading(true);
    placesLib.Place.searchByText({
      textQuery: fullQuery,
      fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount', 'reviews', 'internationalPhoneNumber'],
      maxResultCount: 20,
    }).then(({ places }) => {
      const mappedPlaces = (places || []).map(p => {
        // Flag 1 or 2 stars reviews that are RECENT
        const flagged = (p.reviews || []).filter(r => {
          const isBad = (r.rating || 0) <= 2;
          const isRecent = isReviewRecent(r);
          return isBad && isRecent;
        });
        
        return {
          id: p.id,
          displayName: p.displayName || 'Unnamed Location',
          formattedAddress: p.formattedAddress || 'No Address available',
          location: p.location ? { lat: p.location.lat(), lng: p.location.lng() } : { lat: 0, lng: 0 },
          rating: p.rating,
          userRatingCount: p.userRatingCount,
          reviews: p.reviews,
          flaggedReviews: flagged,
          internationalPhoneNumber: p.internationalPhoneNumber
        } as Business;
      });

      // Sort: Flagged first
      mappedPlaces.sort((a, b) => (b.flaggedReviews?.length || 0) - (a.flaggedReviews?.length || 0));
      
      setBusinesses(mappedPlaces);
      setLoading(false);

      if (mappedPlaces.length > 0 && map) {
        const bounds = new google.maps.LatLngBounds();
        mappedPlaces.forEach(p => bounds.extend(p.location));
        map.fitBounds(bounds, 100);
      }
    }).catch(err => {
      console.error('Places Search Error:', err);
      setError(err instanceof Error ? err.message : String(err));
      setLoading(false);
    });
  }, [placesLib, query, location, map, setError, setBusinesses, setLoading]);

  return null;
}

function MapController({ selectedBusiness }: { selectedBusiness: Business | null }) {
  const map = useMap();

  useEffect(() => {
    if (!map || !selectedBusiness) return;

    map.panTo(selectedBusiness.location);
    map.setZoom(15);
  }, [map, selectedBusiness]);

  return null;
}

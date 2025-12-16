
import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import UserLayout from '@/components/layouts/UserLayout';
import PosterCard from '@/components/PosterCard';
import { Helmet } from 'react-helmet';
import { Search, Filter, SortAsc, SortDesc } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from '@/components/ui/badge';

const UserPosters = () => {
  const [posters, setPosters] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest', 'oldest'
  const [accessFilter, setAccessFilter] = useState('all'); // 'all', 'free', 'paid'
  const [timeFilter, setTimeFilter] = useState('all'); // 'all', 'last_7_days'

  // Pre-defined category chips as requested, plus dynamic ones
  const [popularCategories] = useState([
    'All Posters',
    'Wedding Templates',
    'Pre-Wedding Templates',
    'Instagram Post Templates 1:1',
    'Instagram Story Templates 9:16',
    'Gujarati Quotes Wedding/Love',
    'Business Promotion Photography',
    'Festival Wedding Templates'
  ]);

  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      
      // 1. Fetch Active Categories
      const { data: cats } = await supabase
        .from('poster_categories')
        .select('*')
        .eq('is_active', true)
        .order('name');
      
      if (cats) setCategories(cats);

      // 2. Fetch ALL visible posters (for client-side filtering speed)
      // For very large datasets, server-side pagination is better, but for <1000 items client-side is faster & smoother
      const { data: posts } = await supabase
        .from('posters')
        .select(`
          *,
          poster_categories (
            id,
            name,
            slug
          )
        `)
        .eq('is_visible', true)
        .order('created_at', { ascending: false });

      if (posts) setPosters(posts);
      setLoading(false);
    };

    fetchInitialData();
  }, []);

  // Combined Filtering Logic
  const filteredPosters = useMemo(() => {
    let result = [...posters];

    // 1. Search Query
    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();
      result = result.filter(p => 
        p.name.toLowerCase().includes(lowerQuery) || 
        p.poster_categories?.name?.toLowerCase().includes(lowerQuery)
      );
    }

    // 2. Category Filter (Matches chip name or ID)
    if (selectedCategory !== 'All Posters' && selectedCategory !== 'All') {
      // Check if selectedCategory matches a category ID or Name
      result = result.filter(p => 
        p.category_id === selectedCategory || 
        p.poster_categories?.name === selectedCategory
      );
    }

    // 3. Access Filter (Free/Paid)
    if (accessFilter !== 'all') {
      result = result.filter(p => 
        accessFilter === 'free' ? p.is_free : !p.is_free
      );
    }

    // 4. Time Filter
    if (timeFilter === 'last_7_days') {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      result = result.filter(p => new Date(p.created_at) >= sevenDaysAgo);
    } else if (timeFilter === 'older') {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      result = result.filter(p => new Date(p.created_at) < sevenDaysAgo);
    }

    // 5. Sorting
    result.sort((a, b) => {
      const dateA = new Date(a.created_at);
      const dateB = new Date(b.created_at);
      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

    return result;
  }, [posters, searchQuery, selectedCategory, sortOrder, accessFilter, timeFilter]);

  return (
    <UserLayout>
      <Helmet>
        <title>Browse Posters - Poster Platform</title>
        <meta name="description" content="Browse and download premium posters" />
      </Helmet>
      
      <div className="space-y-6">
        {/* Header & Search */}
        <div className="flex flex-col md:flex-row justify-between items-end md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-white">Browse Posters</h1>
            <p className="text-slate-400 mt-1">Discover thousands of premium templates</p>
          </div>
          
          <div className="relative w-full md:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search posters..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white/10 border border-white/20 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 text-white placeholder:text-slate-400 backdrop-blur-sm transition-all"
            />
          </div>
        </div>

        {/* Horizontal Category Chips */}
        <div className="w-full overflow-x-auto pb-2 scrollbar-hide -mx-4 px-4 md:mx-0 md:px-0">
          <div className="flex gap-3 min-w-max">
            {popularCategories.map((catName) => (
              <button
                key={catName}
                onClick={() => setSelectedCategory(catName)}
                className={`px-5 py-2 rounded-full text-sm font-medium transition-all duration-200 border ${
                  selectedCategory === catName
                    ? 'bg-purple-600 border-purple-600 text-white shadow-lg shadow-purple-900/20 scale-105'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:border-white/30'
                }`}
              >
                {catName}
              </button>
            ))}
            {/* Map remaining categories that are NOT in the popular list */}
            {categories
              .filter(c => !popularCategories.includes(c.name))
              .map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.name)}
                  className={`px-5 py-2 rounded-full text-sm font-medium transition-all duration-200 border ${
                    selectedCategory === cat.name
                      ? 'bg-purple-600 border-purple-600 text-white shadow-lg shadow-purple-900/20 scale-105'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10 hover:border-white/30'
                  }`}
                >
                  {cat.name}
                </button>
            ))}
          </div>
        </div>

        {/* Filters Bar */}
        <div className="flex flex-col sm:flex-row gap-4 bg-white/5 p-4 rounded-xl border border-white/10 backdrop-blur-sm">
           <div className="flex items-center gap-2 text-slate-400 text-sm font-medium min-w-fit">
              <Filter className="w-4 h-4" /> Filters:
           </div>
           
           <div className="flex flex-wrap gap-3 w-full">
              {/* Sort Order */}
              <Select value={sortOrder} onValueChange={setSortOrder}>
                <SelectTrigger className="w-[160px] bg-slate-900/50 border-white/10 text-white h-9">
                  <div className="flex items-center gap-2">
                    {sortOrder === 'newest' ? <SortDesc className="w-4 h-4" /> : <SortAsc className="w-4 h-4" />}
                    <SelectValue placeholder="Sort By" />
                  </div>
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700 text-white">
                  <SelectItem value="newest">Newest First</SelectItem>
                  <SelectItem value="oldest">Oldest First</SelectItem>
                </SelectContent>
              </Select>

              {/* Access Level */}
              <Select value={accessFilter} onValueChange={setAccessFilter}>
                <SelectTrigger className="w-[140px] bg-slate-900/50 border-white/10 text-white h-9">
                  <SelectValue placeholder="Plan Type" />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700 text-white">
                  <SelectItem value="all">All Plans</SelectItem>
                  <SelectItem value="free">Free Only</SelectItem>
                  <SelectItem value="paid">Premium Only</SelectItem>
                </SelectContent>
              </Select>

              {/* Time Filter */}
              <Select value={timeFilter} onValueChange={setTimeFilter}>
                <SelectTrigger className="w-[180px] bg-slate-900/50 border-white/10 text-white h-9">
                  <SelectValue placeholder="Upload Date" />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700 text-white">
                  <SelectItem value="all">Any Time</SelectItem>
                  <SelectItem value="last_7_days">Last 7 Days</SelectItem>
                  <SelectItem value="older">Older Uploads</SelectItem>
                </SelectContent>
              </Select>

              {/* Reset Button (only show if filters are active) */}
              {(selectedCategory !== 'All Posters' || searchQuery || accessFilter !== 'all' || timeFilter !== 'all') && (
                 <button 
                   onClick={() => {
                     setSelectedCategory('All Posters');
                     setSearchQuery('');
                     setAccessFilter('all');
                     setTimeFilter('all');
                     setSortOrder('newest');
                   }}
                   className="text-sm text-red-400 hover:text-red-300 ml-auto px-2"
                 >
                   Reset All
                 </button>
              )}
           </div>
        </div>

        {/* Results Info */}
        <div className="flex justify-between items-center text-sm text-slate-400 px-1">
           <span>Showing {filteredPosters.length} results</span>
           {(selectedCategory !== 'All Posters' || accessFilter !== 'all') && (
             <div className="flex gap-2">
               {selectedCategory !== 'All Posters' && <Badge variant="secondary" className="bg-purple-500/20 text-purple-300 hover:bg-purple-500/30 border-none">{selectedCategory}</Badge>}
               {accessFilter !== 'all' && <Badge variant="secondary" className="bg-blue-500/20 text-blue-300 hover:bg-blue-500/30 border-none">{accessFilter === 'free' ? 'Free Only' : 'Premium'}</Badge>}
             </div>
           )}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
             {[...Array(10)].map((_, i) => (
               <div key={i} className="aspect-[3/4] bg-white/5 rounded-xl animate-pulse" />
             ))}
          </div>
        ) : filteredPosters.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
            {filteredPosters.map((poster) => (
              <PosterCard key={poster.id} poster={poster} />
            ))}
          </div>
        ) : (
          <div className="text-center py-32 bg-white/5 rounded-3xl border border-dashed border-white/10">
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
               <Search className="w-10 h-10 text-slate-500" />
            </div>
            <h3 className="text-xl font-semibold text-white">No posters found</h3>
            <p className="text-slate-400 mt-2 max-w-sm mx-auto">
              We couldn't find any posters matching your current filters. Try adjusting your search or category.
            </p>
            <button 
               onClick={() => {
                 setSelectedCategory('All Posters');
                 setSearchQuery('');
                 setAccessFilter('all');
                 setTimeFilter('all');
               }}
               className="mt-6 px-6 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors"
             >
               Clear Filters
             </button>
          </div>
        )}
      </div>
    </UserLayout>
  );
};

export default UserPosters;

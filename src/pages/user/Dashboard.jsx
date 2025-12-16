
import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/customSupabaseClient';
import UserLayout from '@/components/layouts/UserLayout';
import { motion } from 'framer-motion';
import { Image, Download, Crown, AlertCircle, CheckCircle2, Clock, Lock, ArrowRight } from 'lucide-react';
import { Helmet } from 'react-helmet';
import SubscriptionPlans from '@/components/SubscriptionPlans';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

const UserDashboard = () => {
  const { platformUser } = useAuth();
  const [stats, setStats] = useState({
    totalPosters: 0,
    downloads: 0,
    categories: 0,
  });
  const [subscription, setSubscription] = useState(null);
  const [recentDownloads, setRecentDownloads] = useState([]);
  const [recentUploads, setRecentUploads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();

    // Real-time subscription for new poster uploads
    const channel = supabase
      .channel('public:posters')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posters' }, (payload) => {
        // Optimistically add new poster if visible, or re-fetch
        if (payload.new.is_visible) {
            fetchRecentUploads(); // Re-fetch to get related category data
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [platformUser]);

  const fetchRecentUploads = async () => {
    const { data } = await supabase
        .from('posters')
        .select(`*, category:category_id(name)`)
        .eq('is_visible', true)
        .order('created_at', { ascending: false })
        .limit(8);
    
    if (data) setRecentUploads(data);
  };

  const fetchDashboardData = async () => {
    try {
      // 1. Fetch Basic Stats
      const { count: postersCount } = await supabase.from('posters').select('id', { count: 'exact', head: true }).eq('is_visible', true);
      const { count: downloadsCount } = await supabase.from('download_history').select('id', { count: 'exact', head: true }).eq('user_id', platformUser.id);
      
      setStats({
        totalPosters: postersCount || 0,
        downloads: downloadsCount || 0,
      });

      // 2. Fetch Active Subscription
      const { data: subData } = await supabase
        .from('user_subscriptions')
        .select('*, plans(*)')
        .eq('user_id', platformUser.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      
      setSubscription(subData);

      // 3. Fetch Recent Downloads
      const { data: recent } = await supabase
        .from('download_history')
        .select(`*, posters (name, preview_url)`)
        .eq('user_id', platformUser.id)
        .order('downloaded_at', { ascending: false })
        .limit(5);

      setRecentDownloads(recent || []);

      // 4. Fetch Recent Uploads
      await fetchRecentUploads();

    } catch (error) {
      console.error("Dashboard data error:", error);
    } finally {
      setLoading(false);
    }
  };

  const getDaysRemaining = (endDate) => {
    if (!endDate) return 'Lifetime';
    const end = new Date(endDate);
    const now = new Date();
    const diff = end - now;
    const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
    return days > 0 ? `${days} days` : 'Expired';
  };

  const calculateUsage = () => {
    if (!subscription) return 0;
    if (subscription.plans.is_unlimited) return 0;
    return (subscription.downloads_used / subscription.plans.download_limit) * 100;
  };

  return (
    <UserLayout>
      <Helmet>
        <title>Dashboard - User Panel</title>
        <meta name="description" content="View your poster downloads and statistics" />
      </Helmet>
      <div className="space-y-8 pb-10">
        {/* Welcome Header */}
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">Welcome back, {platformUser.full_name}!</h1>
            <p className="text-gray-400">Manage your downloads and subscription plan.</p>
          </div>
        </div>

        {/* Subscription Status Card */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20"
        >
          <div className="flex flex-col md:flex-row justify-between gap-6">
            <div className="flex-1">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <Crown className="w-6 h-6 text-yellow-500" />
                Current Plan
              </h2>
              {subscription ? (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="text-2xl font-bold text-purple-300">{subscription.plans.plan_name}</span>
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${subscription.is_active ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'}`}>
                        {subscription.is_active ? 'ACTIVE' : 'INACTIVE'}
                      </span>
                    </div>
                    <p className="text-gray-400 text-sm mt-1">
                      Expires: <span className="text-white">{subscription.end_date ? new Date(subscription.end_date).toLocaleDateString() : 'Never'}</span> 
                      <span className="text-gray-500 mx-2">•</span>
                      Remaining: <span className="text-white">{getDaysRemaining(subscription.end_date)}</span>
                    </p>
                  </div>

                  {!subscription.plans.is_unlimited && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-300">Downloads Used</span>
                        <span className="text-white font-medium">{subscription.downloads_used} / {subscription.plans.download_limit}</span>
                      </div>
                      <Progress value={calculateUsage()} className="h-2 bg-slate-700" indicatorClassName="bg-purple-500" />
                    </div>
                  )}
                  
                  {subscription.plans.is_unlimited && (
                    <div className="flex items-center gap-2 text-green-400 bg-green-500/10 p-2 rounded-lg w-fit">
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="text-sm font-medium">Unlimited Downloads Active</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-yellow-300 bg-yellow-500/10 p-3 rounded-lg border border-yellow-500/20">
                    <AlertCircle className="w-5 h-5" />
                    <p className="font-medium">You are currently on the Free Tier.</p>
                  </div>
                  <p className="text-gray-400">Upgrade to unlock premium downloads and features.</p>
                </div>
              )}
            </div>
            
            {/* Quick Stats in Sub Card */}
            <div className="grid grid-cols-2 gap-4 min-w-[300px]">
              <div className="bg-white/5 rounded-lg p-4">
                <div className="flex items-center gap-3 mb-2">
                  <Download className="w-5 h-5 text-blue-400" />
                  <span className="text-gray-300 text-sm">Total Downloads</span>
                </div>
                <span className="text-2xl font-bold text-white">{stats.downloads}</span>
              </div>
              <div className="bg-white/5 rounded-lg p-4">
                <div className="flex items-center gap-3 mb-2">
                  <Image className="w-5 h-5 text-purple-400" />
                  <span className="text-gray-300 text-sm">Available Posters</span>
                </div>
                <span className="text-2xl font-bold text-white">{stats.totalPosters}</span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Recent Uploads Section */}
        <div className="bg-white/10 backdrop-blur-lg rounded-xl border border-white/20 overflow-hidden">
          <div className="p-6 border-b border-white/10 flex justify-between items-center">
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-purple-400" />
              Recently Uploaded
            </h2>
            <Link to="/user/posters" className="text-sm font-medium text-purple-300 hover:text-white flex items-center gap-1 transition-colors">
              View All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-4">
              {recentUploads.length > 0 ? (
                recentUploads.map((poster) => (
                  <Link key={poster.id} to={`/user/posters?highlight=${poster.id}`} className="group block">
                    <div className="relative aspect-[3/4] bg-slate-800 rounded-lg overflow-hidden border border-white/10 transition-all duration-300 group-hover:border-purple-500/50 group-hover:shadow-lg group-hover:shadow-purple-500/20">
                      <img 
                        src={poster.preview_url} 
                        alt={poster.name} 
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute top-2 left-2">
                        <Badge variant={poster.is_free ? "success" : "secondary"} className="shadow-sm backdrop-blur-md">
                          {poster.is_free ? 'FREE' : 'PAID'}
                        </Badge>
                      </div>
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-3 pt-8 translate-y-2 group-hover:translate-y-0 transition-transform">
                        <h4 className="text-white text-sm font-medium truncate">{poster.name}</h4>
                        <p className="text-gray-400 text-xs truncate mt-0.5">{poster.category?.name}</p>
                        <p className="text-gray-500 text-[10px] mt-1.5 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> 
                          {new Date(poster.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))
              ) : (
                 <div className="col-span-full text-center py-8 text-gray-400">
                    No uploads yet.
                 </div>
              )}
            </div>
          </div>
        </div>

        {/* Subscription Plans Section */}
        <section>
          <SubscriptionPlans />
        </section>

        {/* Recent Downloads */}
        <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-bold text-white">Recent Downloads</h2>
            <Link to="/user/downloads" className="text-sm text-purple-300 hover:text-purple-200">View All</Link>
          </div>
          {recentDownloads.length === 0 ? (
            <p className="text-gray-400 text-center py-8">No downloads yet. Start exploring posters!</p>
          ) : (
            <div className="space-y-3">
              {recentDownloads.map((download) => (
                <div key={download.id} className="flex items-center gap-4 p-3 bg-white/5 rounded-lg hover:bg-white/10 transition">
                  <img
                    src={download.posters?.preview_url || 'https://via.placeholder.com/60'}
                    alt={download.posters?.name}
                    className="w-12 h-12 rounded object-cover bg-slate-800"
                  />
                  <div className="flex-1">
                    <p className="text-white font-medium">{download.posters?.name}</p>
                    <p className="text-gray-400 text-sm">
                      {new Date(download.downloaded_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="px-2 py-1 bg-slate-800 rounded text-xs text-gray-300 font-mono uppercase">
                    {download.file_type}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </UserLayout>
  );
};

export default UserDashboard;

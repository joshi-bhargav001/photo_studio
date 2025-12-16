
import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import AdminLayout from '@/components/layouts/AdminLayout';
import { motion } from 'framer-motion';
import { Image, Users, Download, TrendingUp, FolderOpen } from 'lucide-react';
import { Helmet } from 'react-helmet';

const AdminDashboard = () => {
  const [stats, setStats] = useState({
    totalPosters: 0,
    totalUsers: 0,
    totalDownloads: 0,
    totalCategories: 0,
    freeUsers: 0,
    paidUsers: 0,
  });

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    const { data: postersData } = await supabase
      .from('posters')
      .select('id, downloads_count');

    const { data: usersData } = await supabase
      .from('platform_users')
      .select('user_type');

    const { data: categoriesData } = await supabase
      .from('poster_categories')
      .select('id');

    const totalDownloads = postersData?.reduce((sum, p) => sum + (p.downloads_count || 0), 0) || 0;
    const freeUsers = usersData?.filter(u => u.user_type === 'free').length || 0;
    const paidUsers = usersData?.filter(u => u.user_type === 'paid').length || 0;

    setStats({
      totalPosters: postersData?.length || 0,
      totalUsers: usersData?.length || 0,
      totalDownloads,
      totalCategories: categoriesData?.length || 0,
      freeUsers,
      paidUsers,
    });
  };

  const statCards = [
    {
      title: 'Total Posters',
      value: stats.totalPosters,
      icon: Image,
      color: 'purple',
      bgColor: 'bg-purple-500/20',
      iconColor: 'text-purple-400',
    },
    {
      title: 'Total Users',
      value: stats.totalUsers,
      icon: Users,
      color: 'blue',
      bgColor: 'bg-blue-500/20',
      iconColor: 'text-blue-400',
    },
    {
      title: 'Total Downloads',
      value: stats.totalDownloads,
      icon: Download,
      color: 'pink',
      bgColor: 'bg-pink-500/20',
      iconColor: 'text-pink-400',
    },
    {
      title: 'Categories',
      value: stats.totalCategories,
      icon: FolderOpen,
      color: 'green',
      bgColor: 'bg-green-500/20',
      iconColor: 'text-green-400',
    },
  ];

  return (
    <AdminLayout>
      <Helmet>
        <title>Dashboard - Admin Panel</title>
        <meta name="description" content="Admin dashboard for poster management" />
      </Helmet>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Admin Dashboard</h1>
          <p className="text-gray-400">Overview of your platform statistics</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {statCards.map((stat, index) => (
            <motion.div
              key={stat.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20"
            >
              <div className="flex items-center gap-4">
                <div className={`p-3 ${stat.bgColor} rounded-lg`}>
                  <stat.icon className={`w-6 h-6 ${stat.iconColor}`} />
                </div>
                <div>
                  <p className="text-gray-400 text-sm">{stat.title}</p>
                  <p className="text-2xl font-bold text-white">{stat.value}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20"
          >
            <h2 className="text-xl font-bold text-white mb-4">User Distribution</h2>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Free Users</span>
                <span className="text-white font-semibold">{stats.freeUsers}</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-2">
                <div
                  className="bg-green-500 h-2 rounded-full transition-all"
                  style={{ width: `${(stats.freeUsers / stats.totalUsers) * 100}%` }}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Paid Users</span>
                <span className="text-white font-semibold">{stats.paidUsers}</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-2">
                <div
                  className="bg-yellow-500 h-2 rounded-full transition-all"
                  style={{ width: `${(stats.paidUsers / stats.totalUsers) * 100}%` }}
                />
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20"
          >
            <h2 className="text-xl font-bold text-white mb-4">Quick Actions</h2>
            <div className="space-y-3">
              <a
                href="/admin/posters"
                className="block p-3 bg-purple-500/20 hover:bg-purple-500/30 rounded-lg transition text-white"
              >
                Upload New Poster
              </a>
              <a
                href="/admin/categories"
                className="block p-3 bg-blue-500/20 hover:bg-blue-500/30 rounded-lg transition text-white"
              >
                Manage Categories
              </a>
              <a
                href="/admin/users"
                className="block p-3 bg-pink-500/20 hover:bg-pink-500/30 rounded-lg transition text-white"
              >
                View All Users
              </a>
            </div>
          </motion.div>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminDashboard;

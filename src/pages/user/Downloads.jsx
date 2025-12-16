
import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import UserLayout from '@/components/layouts/UserLayout';
import { useAuth } from '@/contexts/AuthContext';
import { Helmet } from 'react-helmet';
import { Download, Calendar, FileImage, FileType, Search, ExternalLink, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { motion } from 'framer-motion';

const UserDownloads = () => {
  const { platformUser } = useAuth();
  const { toast } = useToast();
  const [downloads, setDownloads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (platformUser) {
      fetchDownloadHistory();
    }
  }, [platformUser]);

  const fetchDownloadHistory = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('download_history')
        .select(`
          id,
          downloaded_at,
          file_type,
          poster:poster_id (
            id,
            name,
            preview_url,
            download_files,
            is_free,
            category:category_id (
              name
            )
          )
        `)
        .eq('user_id', platformUser.id)
        .order('downloaded_at', { ascending: false });

      if (error) throw error;
      setDownloads(data || []);
    } catch (error) {
      console.error('Error fetching history:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not load download history.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRedownload = async (poster, fileType, historyId) => {
    setDownloadingId(historyId);
    try {
      const filePath = poster.download_files?.[fileType];

      if (!filePath) {
        throw new Error('File not found');
      }

      let downloadUrl = filePath;
      // If it's a storage path (not a full URL), generate signed URL
      if (!filePath.startsWith('http')) {
        const { data, error } = await supabase.storage
          .from('poster-downloads')
          .createSignedUrl(filePath, 60); // 1 minute expiry

        if (error) throw error;
        downloadUrl = data.signedUrl;
      }

      // Trigger download
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `${poster.name}.${fileType}`);
      document.body.appendChild(link);
      link.click();
      link.remove();

      toast({
        title: "Download Started",
        description: `Re-downloading ${poster.name}...`,
      });

    } catch (error) {
      console.error('Download error:', error);
      toast({
        variant: "destructive",
        title: "Download Failed",
        description: "Could not retrieve the file. It may have been removed.",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const filteredDownloads = downloads.filter(item => 
    item.poster?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.poster?.category?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <UserLayout>
      <Helmet>
        <title>Download History - Poster Platform</title>
        <meta name="description" content="View your past downloads" />
      </Helmet>

      <div className="space-y-8">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Download History</h1>
            <p className="text-slate-500 mt-1">Access your previously downloaded templates</p>
          </div>
          
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search history..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
            />
          </div>
        </div>

        {/* Content Section */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredDownloads.length > 0 ? (
          <div className="space-y-4">
            {filteredDownloads.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="group bg-white rounded-xl border border-slate-200 p-4 hover:shadow-lg transition-all duration-300 flex flex-col sm:flex-row gap-6 items-center"
              >
                {/* Thumbnail */}
                <div className="relative w-full sm:w-24 h-32 sm:h-24 flex-shrink-0 rounded-lg overflow-hidden bg-slate-100 border border-slate-100">
                  {item.poster?.preview_url ? (
                    <img 
                      src={item.poster.preview_url} 
                      alt={item.poster.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <FileImage className="w-8 h-8" />
                    </div>
                  )}
                  <div className="absolute top-1 left-1 bg-black/60 backdrop-blur-sm text-white text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-wider">
                    {item.file_type}
                  </div>
                </div>

                {/* Info */}
                <div className="flex-1 text-center sm:text-left space-y-2 w-full">
                  <div>
                    <h3 className="font-bold text-slate-900 group-hover:text-purple-600 transition-colors">
                      {item.poster?.name || 'Unknown Poster'}
                    </h3>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-1 text-sm text-slate-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {formatDate(item.downloaded_at)}
                      </span>
                      <span className="hidden sm:inline text-slate-300">•</span>
                      <span className="bg-slate-100 px-2 py-0.5 rounded text-xs font-medium text-slate-600">
                        {item.poster?.category?.name || 'Uncategorized'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex sm:flex-col gap-2 w-full sm:w-auto">
                   <Button 
                    variant="outline"
                    className="flex-1 sm:w-32 justify-center gap-2 border-slate-200 hover:border-purple-200 hover:bg-purple-50 text-slate-600 hover:text-purple-700"
                    onClick={() => handleRedownload(item.poster, item.file_type, item.id)}
                    disabled={downloadingId === item.id}
                   >
                     {downloadingId === item.id ? (
                       <Loader2 className="w-4 h-4 animate-spin" />
                     ) : (
                       <Download className="w-4 h-4" />
                     )}
                     Redownload
                   </Button>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-24 bg-white rounded-2xl border border-dashed border-slate-200">
            <div className="w-16 h-16 bg-purple-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Download className="w-8 h-8 text-purple-300" />
            </div>
            <h3 className="text-lg font-semibold text-slate-900">No downloads found</h3>
            <p className="text-slate-500 mt-1 max-w-sm mx-auto">
              {searchQuery ? "Try adjusting your search terms." : "You haven't downloaded any posters yet. Head over to the gallery to get started!"}
            </p>
            {!searchQuery && (
              <Button className="mt-6 bg-purple-600 hover:bg-purple-700" onClick={() => window.location.href = '/user/posters'}>
                Browse Posters
              </Button>
            )}
          </div>
        )}
      </div>
    </UserLayout>
  );
};

export default UserDownloads;

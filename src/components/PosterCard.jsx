
import React, { useState } from 'react';
import { Download, Lock, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/customSupabaseClient';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Link } from 'react-router-dom';

const PosterCard = ({ poster }) => {
  const { platformUser } = useAuth();
  const { toast } = useToast();
  const [downloading, setDownloading] = useState(false);
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);

  const checkSubscriptionAndDownload = async (fileType) => {
    if (!platformUser) return;

    // 1. If poster is free, allow download immediately
    if (poster.is_free) {
      handleDownload(fileType);
      return;
    }

    // 2. If user is free tier, block paid posters
    if (platformUser.user_type === 'free') {
      setShowUpgradeDialog(true);
      return;
    }

    // 3. Check Active Subscription & Limits
    try {
      setDownloading(true);
      
      const { data: sub, error } = await supabase
        .from('user_subscriptions')
        .select('*, plans(download_limit, is_unlimited)')
        .eq('user_id', platformUser.id)
        .eq('is_active', true)
        .maybeSingle();

      if (error) throw error;

      if (!sub) {
        // User has 'paid' status but no active subscription record (edge case or expired)
        setShowUpgradeDialog(true);
        setDownloading(false);
        return;
      }

      // Check Expiry
      if (sub.end_date && new Date(sub.end_date) < new Date()) {
        toast({ variant: "destructive", title: "Plan Expired", description: "Your subscription has expired. Please renew." });
        setShowUpgradeDialog(true);
        setDownloading(false);
        return;
      }

      // Check Limit (if not unlimited)
      if (!sub.plans.is_unlimited && sub.downloads_used >= sub.plans.download_limit) {
        toast({ variant: "destructive", title: "Limit Reached", description: "You have reached your download limit for this period." });
        setDownloading(false);
        return;
      }

      // 4. Proceed to Download & Increment Counter
      await handleDownload(fileType, sub.id, sub.downloads_used + 1);

    } catch (error) {
      console.error('Subscription check error:', error);
      toast({ variant: "destructive", title: "Error", description: "Could not verify subscription." });
      setDownloading(false);
    }
  };

  const handleDownload = async (fileType, subscriptionId = null, newCount = null) => {
    try {
      const filePath = poster.download_files?.[fileType];
      if (!filePath) throw new Error('File not available');

      // Generate Signed URL
      const { data, error } = await supabase.storage
        .from('poster-downloads')
        .createSignedUrl(filePath, 60);

      if (error) throw error;

      // Increment Counter if applicable
      if (subscriptionId) {
        await supabase
          .from('user_subscriptions')
          .update({ downloads_used: newCount })
          .eq('id', subscriptionId);
      }

      // Log History
      await supabase.from('download_history').insert([{
        user_id: platformUser.id,
        poster_id: poster.id,
        file_type: fileType,
        downloaded_at: new Date().toISOString()
      }]);

      // Trigger Browser Download
      const link = document.createElement('a');
      link.href = data.signedUrl;
      link.setAttribute('download', `${poster.name}.${fileType}`);
      document.body.appendChild(link);
      link.click();
      link.remove();

      toast({
        title: "Download Started",
        description: "Your file is being downloaded.",
      });

    } catch (error) {
      console.error('Download error:', error);
      toast({ variant: "destructive", title: "Download Failed", description: "Could not retrieve the file." });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <div className="group relative bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-slate-200">
        <div className="aspect-[3/4] overflow-hidden relative bg-slate-100">
          <img 
            src={poster.preview_url} 
            alt={poster.name} 
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          {!poster.is_free && (
            <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md text-white p-1.5 rounded-full">
              <Lock className="w-4 h-4" />
            </div>
          )}
          {poster.is_free && (
             <div className="absolute top-3 left-3 bg-green-500/90 backdrop-blur-md text-white px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider">
               Free
             </div>
          )}
          
          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-3">
             <Button 
               size="sm" 
               className="bg-white text-slate-900 hover:bg-slate-200"
               onClick={() => checkSubscriptionAndDownload('png')}
               disabled={downloading}
             >
               {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
               PNG
             </Button>
             <Button 
               size="sm" 
               className="bg-purple-600 text-white hover:bg-purple-700 border-none"
               onClick={() => checkSubscriptionAndDownload('psd')}
               disabled={downloading}
             >
                {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
               PSD
             </Button>
          </div>
        </div>
        
        <div className="p-4">
          <h3 className="font-bold text-slate-900 truncate">{poster.name}</h3>
          <div className="flex items-center justify-between mt-1">
             <p className="text-sm text-slate-500">{poster.category?.name || 'Uncategorized'}</p>
             <div className="flex items-center gap-1 text-xs text-slate-400">
               <Download className="w-3 h-3" />
               {poster.downloads_count || 0}
             </div>
          </div>
        </div>
      </div>

      <Dialog open={showUpgradeDialog} onOpenChange={setShowUpgradeDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-purple-600" />
              Premium Poster
            </DialogTitle>
            <DialogDescription>
              This poster is only available to premium subscribers. Upgrade your plan to unlock unlimited downloads and exclusive designs.
            </DialogDescription>
          </DialogHeader>
          <div className="bg-slate-50 p-4 rounded-lg border border-slate-100">
            <h4 className="font-semibold text-slate-900 mb-2">Pro Benefits:</h4>
            <ul className="space-y-2 text-sm text-slate-600">
               <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500" /> Access to all premium files</li>
               <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500" /> High-quality PSD & PNG downloads</li>
               <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500" /> Commercial usage rights</li>
            </ul>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowUpgradeDialog(false)}>Cancel</Button>
            <Link to="/user/dashboard">
              <Button className="w-full sm:w-auto bg-purple-600 hover:bg-purple-700">View Plans</Button>
            </Link>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PosterCard;

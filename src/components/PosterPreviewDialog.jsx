
import React from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Download, X, Crown } from 'lucide-react';

const PosterPreviewDialog = ({ isOpen, onClose, poster, canDownload, onDownload, downloading }) => {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl bg-slate-900/95 border-white/20 text-white">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">{poster.name}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4">
          <div className="relative aspect-square rounded-lg overflow-hidden">
            <img
              src={poster.preview_url}
              alt={poster.name}
              className="w-full h-full object-contain bg-slate-800"
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400">Category: <span className="text-white">{poster.poster_categories?.name}</span></p>
              <p className="text-gray-400 text-sm mt-1">
                Type: <span className={poster.is_free ? 'text-green-400' : 'text-yellow-400'}>
                  {poster.is_free ? 'Free' : 'Premium'}
                </span>
              </p>
            </div>

            {canDownload ? (
              <div className="flex gap-2">
                <Button
                  onClick={() => onDownload('png')}
                  disabled={downloading}
                  className="bg-purple-500 hover:bg-purple-600 text-white"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download PNG
                </Button>
                <Button
                  onClick={() => onDownload('psd')}
                  disabled={downloading}
                  className="bg-pink-500 hover:bg-pink-600 text-white"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Download PSD
                </Button>
              </div>
            ) : (
              <Button className="bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600 text-white">
                <Crown className="w-4 h-4 mr-2" />
                Upgrade to Download
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PosterPreviewDialog;

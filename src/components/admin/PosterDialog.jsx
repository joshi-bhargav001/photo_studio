
import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Upload, X, FileImage as FileIcon, Loader2, CheckCircle2 } from 'lucide-react';

const PosterDialog = ({ isOpen, onClose, poster }) => {
  const { platformUser } = useAuth();
  const { toast } = useToast();
  const [categories, setCategories] = useState([]);
  
  // Form State
  const [formData, setFormData] = useState({
    name: '',
    category_id: '',
    is_free: false,
    is_visible: true,
    preview_url: '',
    download_files: { png: '', psd: '' },
  });

  // Upload State
  const [uploadStatus, setUploadStatus] = useState({
    preview: { uploading: false, progress: 0, fileName: '' },
    png: { uploading: false, progress: 0, fileName: '' },
    psd: { uploading: false, progress: 0, fileName: '' }
  });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (poster) {
      setFormData({
        name: poster.name || '',
        category_id: poster.category_id || '',
        is_free: poster.is_free ?? false,
        is_visible: poster.is_visible ?? true,
        preview_url: poster.preview_url || '',
        download_files: poster.download_files || { png: '', psd: '' },
      });
      // Reset upload status for edit mode (assuming URLs are already there)
      setUploadStatus({
        preview: { uploading: false, progress: 100, fileName: 'Current Preview Image' },
        png: { uploading: false, progress: 100, fileName: 'Current PNG File' },
        psd: { uploading: false, progress: 100, fileName: 'Current PSD File' }
      });
    } else {
      resetForm();
    }
  }, [poster, isOpen]);

  const resetForm = () => {
    setFormData({
      name: '',
      category_id: '',
      is_free: false,
      is_visible: true,
      preview_url: '',
      download_files: { png: '', psd: '' },
    });
    setUploadStatus({
      preview: { uploading: false, progress: 0, fileName: '' },
      png: { uploading: false, progress: 0, fileName: '' },
      psd: { uploading: false, progress: 0, fileName: '' }
    });
  };

  const fetchCategories = async () => {
    const { data } = await supabase
      .from('poster_categories')
      .select('*')
      .eq('is_active', true)
      .order('name');
    setCategories(data || []);
  };

  const generateSecureFileName = (originalName) => {
    const fileExt = originalName.split('.').pop();
    const randomString = Math.random().toString(36).substring(2, 15);
    const timestamp = Date.now();
    return `${timestamp}-${randomString}.${fileExt}`;
  };

  const handleFileUpload = async (file, type) => {
    if (!file) return;

    // Set uploading state
    setUploadStatus(prev => ({
      ...prev,
      [type]: { uploading: true, progress: 0, fileName: file.name }
    }));

    try {
      const secureFileName = generateSecureFileName(file.name);
      let bucketName = type === 'preview' ? 'poster-previews' : 'poster-downloads';
      
      // Upload to Supabase Storage
      const { data, error } = await supabase.storage
        .from(bucketName)
        .upload(secureFileName, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (error) throw error;

      // Get URL/Path
      let fileUrl = '';
      if (type === 'preview') {
        const { data: { publicUrl } } = supabase.storage
          .from(bucketName)
          .getPublicUrl(secureFileName);
        fileUrl = publicUrl;
      } else {
        // For downloads, we store the path to generate signed URLs later
        fileUrl = data.path; 
      }

      // Update Form Data
      setFormData(prev => {
        if (type === 'preview') {
          return { ...prev, preview_url: fileUrl };
        } else {
          return {
            ...prev,
            download_files: {
              ...prev.download_files,
              [type]: fileUrl
            }
          };
        }
      });

      // Update Status to Complete
      setUploadStatus(prev => ({
        ...prev,
        [type]: { uploading: false, progress: 100, fileName: file.name }
      }));

      toast({
        title: "Upload Complete",
        description: `${file.name} uploaded successfully.`,
      });

    } catch (error) {
      console.error('Upload error:', error);
      setUploadStatus(prev => ({
        ...prev,
        [type]: { uploading: false, progress: 0, fileName: '' } // Reset on fail
      }));
      toast({
        variant: "destructive",
        title: "Upload Failed",
        description: error.message,
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation
    if (!formData.preview_url || !formData.download_files.png) {
      toast({
        variant: "destructive",
        title: "Missing Files",
        description: "Please upload at least a preview image and a PNG file.",
      });
      return;
    }

    setSaving(true);

    try {
      const dataToSave = {
        ...formData,
        created_by: platformUser?.id,
      };

      if (poster) {
        const { error } = await supabase
          .from('posters')
          .update(dataToSave)
          .eq('id', poster.id);
        if (error) throw error;
        toast({ title: "Success", description: "Poster updated successfully" });
      } else {
        const { error } = await supabase
          .from('posters')
          .insert(dataToSave);
        if (error) throw error;
        toast({ title: "Success", description: "Poster created successfully" });
      }

      onClose();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const renderFileUpload = (label, type, accept) => (
    <div className="space-y-2">
      <Label className="text-gray-200">{label}</Label>
      <div className={`
        relative border-2 border-dashed rounded-lg p-4 transition-all
        ${uploadStatus[type].progress === 100 ? 'border-green-500/50 bg-green-500/10' : 'border-white/20 hover:bg-white/5'}
      `}>
        <input
          type="file"
          accept={accept}
          onChange={(e) => handleFileUpload(e.target.files[0], type)}
          disabled={uploadStatus[type].uploading}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
        />
        
        <div className="flex items-center gap-3">
          {uploadStatus[type].uploading ? (
            <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
          ) : uploadStatus[type].progress === 100 ? (
            type === 'preview' && formData.preview_url ? (
              <img src={formData.preview_url} alt="Preview" className="w-10 h-10 object-cover rounded" />
            ) : (
              <CheckCircle2 className="w-8 h-8 text-green-500" />
            )
          ) : (
            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center">
              <Upload className="w-5 h-5 text-gray-400" />
            </div>
          )}
          
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">
              {uploadStatus[type].uploading ? 'Uploading...' : 
               uploadStatus[type].fileName || `Click to upload ${type.toUpperCase()}`}
            </p>
            {uploadStatus[type].progress === 100 && (
               <p className="text-xs text-green-400">Upload complete</p>
            )}
            {!uploadStatus[type].fileName && !uploadStatus[type].uploading && (
               <p className="text-xs text-gray-500">Supported: {accept}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-slate-900/95 border-white/20 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">
            {poster ? 'Edit Poster' : 'Upload New Poster'}
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            Upload files to generate secure download links.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="col-span-full">
              <Label className="text-gray-200">Poster Name</Label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({...formData, name: e.target.value})}
                className="w-full mt-2 px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500"
                placeholder="e.g. Royal Wedding Invitation"
                required
              />
            </div>

            <div className="col-span-full">
              <Label className="text-gray-200">Category</Label>
              <select
                value={formData.category_id}
                onChange={(e) => setFormData({...formData, category_id: e.target.value})}
                className="w-full mt-2 px-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                required
              >
                <option value="" className="bg-slate-900">Select a category</option>
                {categories.map(cat => (
                  <option key={cat.id} value={cat.id} className="bg-slate-900">{cat.name}</option>
                ))}
              </select>
            </div>

            {/* File Uploads */}
            <div className="col-span-full space-y-4">
              {renderFileUpload("Preview Image (JPG)", "preview", ".jpg,.jpeg,.png")}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {renderFileUpload("PNG Download File", "png", ".png")}
                {renderFileUpload("PSD Download File", "psd", ".psd")}
              </div>
            </div>

            {/* Toggles */}
            <div className="col-span-full flex items-center justify-between p-4 bg-white/5 rounded-lg border border-white/10">
               <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="is_free"
                    checked={formData.is_free}
                    onChange={(e) => setFormData({...formData, is_free: e.target.checked})}
                    className="w-5 h-5 rounded border-gray-500 text-purple-600 focus:ring-purple-500 bg-transparent"
                  />
                  <div className="flex flex-col">
                    <Label htmlFor="is_free" className="text-white font-medium cursor-pointer">Free Poster</Label>
                    <span className="text-xs text-gray-400">Available to all registered users</span>
                  </div>
               </div>

               <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    id="is_visible"
                    checked={formData.is_visible}
                    onChange={(e) => setFormData({...formData, is_visible: e.target.checked})}
                    className="w-5 h-5 rounded border-gray-500 text-purple-600 focus:ring-purple-500 bg-transparent"
                  />
                  <div className="flex flex-col">
                    <Label htmlFor="is_visible" className="text-white font-medium cursor-pointer">Visible</Label>
                    <span className="text-xs text-gray-400">Show in browse page</span>
                  </div>
               </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-white/10">
            <Button
              type="button"
              onClick={onClose}
              variant="outline"
              className="flex-1 border-white/20 text-white hover:bg-white/10"
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving || uploadStatus.preview.uploading || uploadStatus.png.uploading || uploadStatus.psd.uploading}
              className="flex-1 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-semibold"
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                </span>
              ) : (
                poster ? 'Update Poster' : 'Save Poster'
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default PosterDialog;

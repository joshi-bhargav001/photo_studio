
import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import AdminLayout from '@/components/layouts/AdminLayout';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { motion } from 'framer-motion';
import { Plus, Edit, Trash2, Image, Eye, EyeOff } from 'lucide-react';
import PosterDialog from '@/components/admin/PosterDialog';
import { Helmet } from 'react-helmet';

const AdminPosters = () => {
  const { toast } = useToast();
  const [posters, setPosters] = useState([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPoster, setEditingPoster] = useState(null);

  useEffect(() => {
    fetchPosters();
  }, []);

  const fetchPosters = async () => {
    const { data } = await supabase
      .from('posters')
      .select(`
        *,
        poster_categories (
          name
        )
      `)
      .order('created_at', { ascending: false });

    setPosters(data || []);
  };

  const toggleVisibility = async (poster) => {
    const { error } = await supabase
      .from('posters')
      .update({ is_visible: !poster.is_visible })
      .eq('id', poster.id);

    if (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    } else {
      toast({
        title: "Success",
        description: "Visibility updated",
      });
      fetchPosters();
    }
  };

  const handleDelete = async (id) => {
    const { error } = await supabase
      .from('posters')
      .delete()
      .eq('id', id);

    if (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    } else {
      toast({
        title: "Success",
        description: "Poster deleted successfully",
      });
      fetchPosters();
    }
  };

  const handleEdit = (poster) => {
    setEditingPoster(poster);
    setIsDialogOpen(true);
  };

  const handleDialogClose = () => {
    setIsDialogOpen(false);
    setEditingPoster(null);
    fetchPosters();
  };

  return (
    <AdminLayout>
      <Helmet>
        <title>Posters - Admin Panel</title>
        <meta name="description" content="Manage posters and uploads" />
      </Helmet>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">Posters</h1>
            <p className="text-gray-400">Manage your poster collection</p>
          </div>
          <Button
            onClick={() => setIsDialogOpen(true)}
            className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
          >
            <Plus className="w-4 h-4 mr-2" />
            Upload Poster
          </Button>
        </div>

        {posters.length === 0 ? (
          <div className="text-center py-12 bg-white/10 backdrop-blur-lg rounded-xl border border-white/20">
            <Image className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-400 text-lg">No posters yet</p>
            <p className="text-gray-500 mt-2">Upload your first poster to get started</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {posters.map((poster, index) => (
              <motion.div
                key={poster.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="bg-white/10 backdrop-blur-lg rounded-xl overflow-hidden border border-white/20"
              >
                <div className="relative aspect-square">
                  <img
                    src={poster.preview_url}
                    alt={poster.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 right-2 flex gap-2">
                    <span className={`px-2 py-1 rounded text-xs ${
                      poster.is_free 
                        ? 'bg-green-500/80 text-white' 
                        : 'bg-yellow-500/80 text-white'
                    }`}>
                      {poster.is_free ? 'FREE' : 'PREMIUM'}
                    </span>
                  </div>
                </div>
                <div className="p-4">
                  <h3 className="text-white font-semibold mb-1">{poster.name}</h3>
                  <p className="text-gray-400 text-sm mb-3">{poster.poster_categories?.name}</p>
                  <div className="flex items-center justify-between text-xs text-gray-400 mb-3">
                    <span>Downloads: {poster.downloads_count}</span>
                    <span className={poster.is_visible ? 'text-green-400' : 'text-red-400'}>
                      {poster.is_visible ? 'Visible' : 'Hidden'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => toggleVisibility(poster)}
                      variant="outline"
                      size="sm"
                      className="flex-1 border-white/20 text-white hover:bg-white/10"
                    >
                      {poster.is_visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                    <Button
                      onClick={() => handleEdit(poster)}
                      variant="outline"
                      size="sm"
                      className="flex-1 border-white/20 text-white hover:bg-white/10"
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      onClick={() => handleDelete(poster.id)}
                      variant="outline"
                      size="sm"
                      className="border-red-500/20 text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        <PosterDialog
          isOpen={isDialogOpen}
          onClose={handleDialogClose}
          poster={editingPoster}
        />
      </div>
    </AdminLayout>
  );
};

export default AdminPosters;

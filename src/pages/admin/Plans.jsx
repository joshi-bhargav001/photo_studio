
import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import AdminLayout from '@/components/layouts/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Pencil, Trash2, Plus, CheckCircle, XCircle } from 'lucide-react';
import { Helmet } from 'react-helmet';

const AdminPlans = () => {
  const { toast } = useToast();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    plan_name: '',
    price: '',
    duration_days: '',
    download_limit: '',
    is_unlimited: false,
    description: '',
    features: '', // Comma separated string for simple input
    status: 'active'
  });

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('plans')
        .select('*')
        .order('price', { ascending: true });

      if (error) throw error;
      setPlans(data || []);
    } catch (error) {
      console.error('Error fetching plans:', error);
      toast({ variant: "destructive", title: "Error", description: "Failed to load plans" });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenDialog = (plan = null) => {
    if (plan) {
      setEditingPlan(plan);
      setFormData({
        plan_name: plan.plan_name,
        price: plan.price,
        duration_days: plan.duration_days || '',
        download_limit: plan.download_limit || '',
        is_unlimited: plan.is_unlimited,
        description: plan.description || '',
        features: Array.isArray(plan.features) ? plan.features.join(', ') : '',
        status: plan.status
      });
    } else {
      setEditingPlan(null);
      setFormData({
        plan_name: '',
        price: '',
        duration_days: '',
        download_limit: '',
        is_unlimited: false,
        description: '',
        features: '',
        status: 'active'
      });
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const featuresArray = formData.features.split(',').map(f => f.trim()).filter(f => f);
      
      const payload = {
        plan_name: formData.plan_name,
        price: parseFloat(formData.price),
        duration_days: formData.duration_days ? parseInt(formData.duration_days) : null,
        download_limit: formData.is_unlimited ? null : (formData.download_limit ? parseInt(formData.download_limit) : null),
        is_unlimited: formData.is_unlimited,
        description: formData.description,
        features: featuresArray,
        status: formData.status
      };

      let error;
      if (editingPlan) {
        const { error: updateError } = await supabase
          .from('plans')
          .update(payload)
          .eq('id', editingPlan.id);
        error = updateError;
      } else {
        const { error: insertError } = await supabase
          .from('plans')
          .insert([payload]);
        error = insertError;
      }

      if (error) throw error;

      toast({ title: "Success", description: `Plan ${editingPlan ? 'updated' : 'created'} successfully` });
      setIsDialogOpen(false);
      fetchPlans();
    } catch (error) {
      console.error('Error saving plan:', error);
      toast({ variant: "destructive", title: "Error", description: error.message });
    }
  };

  const toggleStatus = async (plan) => {
    const newStatus = plan.status === 'active' ? 'inactive' : 'active';
    const { error } = await supabase
      .from('plans')
      .update({ status: newStatus })
      .eq('id', plan.id);

    if (error) {
      toast({ variant: "destructive", title: "Error", description: "Failed to update status" });
    } else {
      toast({ title: "Updated", description: `Plan is now ${newStatus}` });
      fetchPlans();
    }
  };

  return (
    <AdminLayout>
      <Helmet>
        <title>Manage Plans - Admin</title>
      </Helmet>
      
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Subscription Plans</h1>
          <p className="text-gray-400">Create and manage subscription packages</p>
        </div>
        <Button onClick={() => handleOpenDialog()} className="bg-purple-600 hover:bg-purple-700">
          <Plus className="w-4 h-4 mr-2" /> New Plan
        </Button>
      </div>

      <div className="bg-white/10 backdrop-blur-md rounded-xl border border-white/20 overflow-hidden">
        <Table>
          <TableHeader className="bg-white/5">
            <TableRow className="hover:bg-transparent border-white/10">
              <TableHead className="text-gray-300">Plan Name</TableHead>
              <TableHead className="text-gray-300">Price (₹)</TableHead>
              <TableHead className="text-gray-300">Duration</TableHead>
              <TableHead className="text-gray-300">Limit</TableHead>
              <TableHead className="text-gray-300">Status</TableHead>
              <TableHead className="text-gray-300 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plans.map((plan) => (
              <TableRow key={plan.id} className="hover:bg-white/5 border-white/10">
                <TableCell className="font-medium text-white">{plan.plan_name}</TableCell>
                <TableCell className="text-gray-300">₹{plan.price}</TableCell>
                <TableCell className="text-gray-300">{plan.duration_days ? `${plan.duration_days} Days` : 'Lifetime'}</TableCell>
                <TableCell className="text-gray-300">
                  {plan.is_unlimited ? 'Unlimited' : `${plan.download_limit} Downloads`}
                </TableCell>
                <TableCell>
                  <Badge variant={plan.status === 'active' ? 'success' : 'secondary'} 
                    className={plan.status === 'active' ? 'bg-green-500/20 text-green-300 hover:bg-green-500/30' : 'bg-gray-500/20 text-gray-400 hover:bg-gray-500/30'}>
                    {plan.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="icon" onClick={() => toggleStatus(plan)} className="text-gray-400 hover:text-white hover:bg-white/10">
                      {plan.status === 'active' ? <CheckCircle className="w-4 h-4 text-green-400" /> : <XCircle className="w-4 h-4 text-red-400" />}
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(plan)} className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10">
                      <Pencil className="w-4 h-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px] bg-slate-900 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle>{editingPlan ? 'Edit Plan' : 'Create New Plan'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="plan_name">Plan Name</Label>
              <Input id="plan_name" value={formData.plan_name} onChange={e => setFormData({...formData, plan_name: e.target.value})} required className="bg-slate-800 border-slate-700" />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="price">Price (₹)</Label>
                <Input type="number" id="price" value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} required className="bg-slate-800 border-slate-700" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="duration">Duration (Days)</Label>
                <Input type="number" id="duration" placeholder="Empty for Lifetime" value={formData.duration_days} onChange={e => setFormData({...formData, duration_days: e.target.value})} className="bg-slate-800 border-slate-700" />
              </div>
            </div>

            <div className="flex items-center gap-2 py-2">
              <input 
                type="checkbox" 
                id="is_unlimited" 
                checked={formData.is_unlimited} 
                onChange={e => setFormData({...formData, is_unlimited: e.target.checked})}
                className="rounded border-slate-700 bg-slate-800 text-purple-600 focus:ring-purple-600"
              />
              <Label htmlFor="is_unlimited" className="cursor-pointer">Unlimited Downloads?</Label>
            </div>

            {!formData.is_unlimited && (
              <div className="space-y-2">
                <Label htmlFor="download_limit">Download Limit</Label>
                <Input type="number" id="download_limit" value={formData.download_limit} onChange={e => setFormData({...formData, download_limit: e.target.value})} className="bg-slate-800 border-slate-700" />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="description">Short Description</Label>
              <Input id="description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} className="bg-slate-800 border-slate-700" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="features">Features (comma separated)</Label>
              <textarea 
                id="features" 
                value={formData.features} 
                onChange={e => setFormData({...formData, features: e.target.value})} 
                className="w-full h-20 rounded-md border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-600"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setIsDialogOpen(false)} className="text-gray-400">Cancel</Button>
              <Button type="submit" className="bg-purple-600 hover:bg-purple-700">Save Plan</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminPlans;

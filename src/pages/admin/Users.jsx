
import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import AdminLayout from '@/components/layouts/AdminLayout';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { motion } from 'framer-motion';
import { Users as UsersIcon, Crown, User, CreditCard, History, Calendar, Download, AlertCircle } from 'lucide-react';
import { Helmet } from 'react-helmet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from '@/components/ui/badge';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

const AdminUsers = () => {
  const { toast } = useToast();
  const [users, setUsers] = useState([]);
  const [availablePlans, setAvailablePlans] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Modal States
  const [selectedUser, setSelectedUser] = useState(null);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [userHistory, setUserHistory] = useState([]);
  
  // Plan Assignment State
  const [newPlanId, setNewPlanId] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  
  // Date State
  const [startDate, setStartDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');

  useEffect(() => {
    fetchUsers();
    fetchPlans();
  }, []);

  const fetchUsers = async () => {
    try {
      // Fetch users with their active subscription
      const { data, error } = await supabase
        .from('platform_users')
        .select(`
          *,
          user_subscriptions(
            *,
            plans(plan_name, download_limit, is_unlimited)
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error("Error fetching users:", error);
      toast({ variant: "destructive", title: "Error", description: "Failed to load users" });
    } finally {
      setLoading(false);
    }
  };

  const fetchPlans = async () => {
    const { data } = await supabase.from('plans').select('*').eq('status', 'active');
    setAvailablePlans(data || []);
  };

  const getActiveSubscription = (user) => {
    if (!user.user_subscriptions) return null;
    // Find the one marked as active
    return user.user_subscriptions.find(sub => sub.is_active);
  };

  // Helper to get today's date in YYYY-MM-DD string (Local Time)
  const getTodayString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleOpenPlanModal = (user) => {
    setSelectedUser(user);
    setNewPlanId('');
    setStartDate(getTodayString());
    setExpiryDate('');
    setIsPlanModalOpen(true);
  };

  const handlePlanSelect = (planId) => {
    setNewPlanId(planId);
    const plan = availablePlans.find(p => p.id === planId);
    
    if (plan && startDate) {
      if (plan.duration_days) {
        const start = new Date(startDate);
        const end = new Date(start);
        end.setDate(end.getDate() + plan.duration_days);
        // Format to YYYY-MM-DD
        const year = end.getFullYear();
        const month = String(end.getMonth() + 1).padStart(2, '0');
        const day = String(end.getDate()).padStart(2, '0');
        setExpiryDate(`${year}-${month}-${day}`);
      } else {
        // Lifetime
        setExpiryDate('');
      }
    }
  };

  const handleStartDateChange = (e) => {
    const newStart = e.target.value;
    setStartDate(newStart);
    
    const plan = availablePlans.find(p => p.id === newPlanId);
    if (plan && plan.duration_days && newStart) {
      const start = new Date(newStart);
      const end = new Date(start);
      end.setDate(end.getDate() + plan.duration_days);
      
      const year = end.getFullYear();
      const month = String(end.getMonth() + 1).padStart(2, '0');
      const day = String(end.getDate()).padStart(2, '0');
      setExpiryDate(`${year}-${month}-${day}`);
    }
  };

  const handleOpenHistoryModal = async (user) => {
    setSelectedUser(user);
    setIsHistoryModalOpen(true);
    
    const { data } = await supabase
      .from('payments')
      .select(`
        *,
        plans(plan_name)
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
      
    setUserHistory(data || []);
  };

  const handleAssignPlan = async () => {
    if (!selectedUser || !newPlanId || !startDate) return;
    
    const selectedPlanData = availablePlans.find(p => p.id === newPlanId);
    if (!selectedPlanData) return;

    // Validation
    if (selectedPlanData.duration_days && !expiryDate) {
      toast({ variant: "destructive", title: "Validation Error", description: "Expiry date is required for this plan." });
      return;
    }

    if (expiryDate) {
      const start = new Date(startDate);
      const end = new Date(expiryDate);
      if (end <= start) {
        toast({ variant: "destructive", title: "Validation Error", description: "Expiry date must be after start date." });
        return;
      }
    }

    setAssignLoading(true);

    try {
      // 1. Deactivate current active subscriptions
      await supabase
        .from('user_subscriptions')
        .update({ is_active: false })
        .eq('user_id', selectedUser.id)
        .eq('is_active', true);

      // 2. Prepare dates
      // Convert YYYY-MM-DD to ISO timestamps (taking start of day for start, end of day? No, usually just date is enough for DB if type is timestamp)
      // We will append T00:00:00Z for simplicity or handle as string if DB accepts it. DB is timestamp with time zone.
      const isoStartDate = new Date(startDate).toISOString();
      const isoEndDate = expiryDate ? new Date(expiryDate).toISOString() : null;

      // 3. Insert new subscription
      const { error: subError } = await supabase
        .from('user_subscriptions')
        .insert([{
          user_id: selectedUser.id,
          plan_id: newPlanId,
          start_date: isoStartDate,
          end_date: isoEndDate,
          downloads_used: 0,
          is_active: true
        }]);

      if (subError) throw subError;

      // 4. Update user type to paid
      await supabase
        .from('platform_users')
        .update({ user_type: 'paid' })
        .eq('id', selectedUser.id);

      // 5. Record in payments table (Admin Action)
      await supabase.from('payments').insert([{
        user_id: selectedUser.id,
        plan_id: newPlanId,
        amount: selectedPlanData.price,
        payment_id: 'manual_admin_assignment',
        payment_status: 'admin_assigned',
        start_date: isoStartDate,
        expiry_date: isoEndDate,
      }]);

      toast({
        title: "Plan Assigned Successfully",
        description: `${selectedUser.full_name} is now on ${selectedPlanData.plan_name}.`,
      });

      setIsPlanModalOpen(false);
      fetchUsers(); // Refresh list

    } catch (error) {
      console.error("Assignment Error:", error);
      toast({
        variant: "destructive",
        title: "Assignment Failed",
        description: error.message
      });
    } finally {
      setAssignLoading(false);
    }
  };

  const selectedPlanDetails = availablePlans.find(p => p.id === newPlanId);
  const isLifetime = selectedPlanDetails?.duration_days === null;

  return (
    <AdminLayout>
      <Helmet>
        <title>Users - Admin Panel</title>
      </Helmet>
      
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">User Management</h1>
          <p className="text-gray-400">Manage platform users, assign plans, and view history.</p>
        </div>

        {users.length === 0 && !loading ? (
          <div className="text-center py-12 bg-white/10 backdrop-blur-lg rounded-xl border border-white/20">
            <UsersIcon className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-400 text-lg">No users found.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {users.map((user, index) => {
              const activeSub = getActiveSubscription(user);
              
              return (
                <motion.div
                  key={user.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20 flex flex-col md:flex-row justify-between gap-6"
                >
                  {/* User Info */}
                  <div className="flex items-start gap-4 flex-1">
                    <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center shrink-0">
                      {user.user_type === 'admin' ? (
                        <Crown className="w-6 h-6 text-white" />
                      ) : (
                        <User className="w-6 h-6 text-white" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-white font-semibold text-lg">{user.full_name || 'No Name'}</h3>
                        <Badge variant="outline" className={`border-none ${
                            user.user_type === 'admin' ? 'bg-purple-500/20 text-purple-300' : 
                            user.user_type === 'paid' ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-500/20 text-slate-300'
                        }`}>
                          {user.user_type.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="text-gray-400 text-sm">{user.email}</p>
                      <p className="text-gray-500 text-xs mt-1">Joined: {new Date(user.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>

                  {/* Current Plan Info */}
                  <div className="flex-1 bg-black/20 rounded-lg p-3 text-sm">
                     <p className="text-gray-400 text-xs uppercase tracking-wider mb-2 font-semibold">Current Subscription</p>
                     {activeSub ? (
                       <div className="space-y-1">
                          <p className="text-white font-medium flex items-center gap-2">
                            <CreditCard className="w-3 h-3 text-purple-400" />
                            {activeSub.plans?.plan_name || 'Unknown Plan'}
                          </p>
                          <p className="text-gray-300 flex items-center gap-2">
                             <Calendar className="w-3 h-3 text-blue-400" />
                             Exp: {activeSub.end_date ? new Date(activeSub.end_date).toLocaleDateString() : 'Lifetime'}
                          </p>
                          <p className="text-gray-300 flex items-center gap-2">
                             <Download className="w-3 h-3 text-green-400" />
                             Used: {activeSub.downloads_used} / {activeSub.plans?.is_unlimited ? '∞' : activeSub.plans?.download_limit}
                          </p>
                       </div>
                     ) : (
                       <p className="text-gray-500 italic">No active plan (Free Tier)</p>
                     )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row items-center gap-3 self-center md:self-start">
                    <Button 
                      onClick={() => handleOpenPlanModal(user)}
                      className="w-full sm:w-auto bg-purple-600 hover:bg-purple-700 text-white"
                      size="sm"
                    >
                      <CreditCard className="w-4 h-4 mr-2" />
                      Change Plan
                    </Button>
                    <Button 
                      onClick={() => handleOpenHistoryModal(user)}
                      variant="outline"
                      className="w-full sm:w-auto border-white/20 text-white hover:bg-white/10"
                      size="sm"
                    >
                      <History className="w-4 h-4 mr-2" />
                      History
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* Change Plan Modal */}
      <Dialog open={isPlanModalOpen} onOpenChange={setIsPlanModalOpen}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Assign Plan</DialogTitle>
            <DialogDescription className="text-slate-400">
              Manually assign a subscription plan to <span className="text-white font-medium">{selectedUser?.full_name}</span>.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-5 py-4">
            {getActiveSubscription(selectedUser || {}) && (
              <div className="flex items-start gap-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-md text-sm text-amber-200">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p>
                  This user already has an active 
                  <span className="font-bold mx-1">
                    {getActiveSubscription(selectedUser || {}).plans?.plan_name}
                  </span> 
                  subscription. Assigning a new plan will replace it immediately.
                </p>
              </div>
            )}

            <div className="grid gap-2">
              <Label htmlFor="plan">Select Plan</Label>
              <Select onValueChange={handlePlanSelect} value={newPlanId}>
                <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                  <SelectValue placeholder="Select a plan..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-slate-700 text-white">
                  {availablePlans.map((plan) => (
                    <SelectItem key={plan.id} value={plan.id}>
                      {plan.plan_name} - ₹{plan.price} ({plan.duration_days ? `${plan.duration_days} days` : 'Lifetime'})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="start_date">Start Date</Label>
                <Input
                  id="start_date"
                  type="date"
                  value={startDate}
                  onChange={handleStartDateChange}
                  className="bg-slate-800 border-slate-700 text-white"
                />
              </div>

              <div className="grid gap-2">
                <Label htmlFor="expiry_date">Expiry Date</Label>
                <Input
                  id="expiry_date"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  disabled={isLifetime || !newPlanId}
                  className={`bg-slate-800 border-slate-700 text-white ${isLifetime ? 'opacity-50 cursor-not-allowed' : ''}`}
                />
                {isLifetime && <span className="text-[10px] text-green-400">Lifetime - No expiry</span>}
              </div>
            </div>

            {selectedPlanDetails && (
              <div className="bg-slate-800/50 p-3 rounded text-xs space-y-1 text-slate-300 border border-slate-700">
                <p className="font-semibold text-white mb-2">Summary:</p>
                <div className="flex justify-between">
                  <span>Plan:</span>
                  <span className="text-white">{selectedPlanDetails.plan_name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Start:</span>
                  <span className="text-white">{startDate || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span>Expiry:</span>
                  <span className="text-white">{isLifetime ? 'Never' : (expiryDate || '-')}</span>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsPlanModalOpen(false)} className="text-gray-400">Cancel</Button>
            <Button 
              onClick={handleAssignPlan} 
              disabled={!newPlanId || !startDate || assignLoading}
              className="bg-purple-600 hover:bg-purple-700"
            >
              {assignLoading ? 'Assigning...' : 'Confirm Assignment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History Modal */}
      <Dialog open={isHistoryModalOpen} onOpenChange={setIsHistoryModalOpen}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white sm:max-w-[800px]">
          <DialogHeader>
            <DialogTitle>Payment & Plan History</DialogTitle>
            <DialogDescription className="text-slate-400">
               History for {selectedUser?.full_name}
            </DialogDescription>
          </DialogHeader>
          
          <div className="max-h-[60vh] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-slate-700 hover:bg-transparent">
                  <TableHead className="text-slate-300">Date Added</TableHead>
                  <TableHead className="text-slate-300">Plan</TableHead>
                  <TableHead className="text-slate-300">Duration</TableHead>
                  <TableHead className="text-slate-300">Amount</TableHead>
                  <TableHead className="text-slate-300">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {userHistory.length > 0 ? (
                  userHistory.map((record) => (
                    <TableRow key={record.id} className="border-slate-800 hover:bg-white/5">
                      <TableCell className="text-slate-300 text-xs">
                        {new Date(record.created_at).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="font-medium text-white">
                        {record.plans?.plan_name || 'Unknown'}
                      </TableCell>
                      <TableCell className="text-slate-300 text-xs">
                        {record.start_date ? new Date(record.start_date).toLocaleDateString() : '-'} 
                        <span className="mx-1">to</span>
                        {record.expiry_date ? new Date(record.expiry_date).toLocaleDateString() : 'Lifetime'}
                      </TableCell>
                      <TableCell className="text-slate-300">₹{record.amount}</TableCell>
                      <TableCell>
                        <Badge variant={record.payment_status === 'success' || record.payment_status === 'admin_assigned' ? 'success' : 'destructive'} className="text-[10px]">
                          {record.payment_status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-slate-500 py-8">
                      No history found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
};

export default AdminUsers;

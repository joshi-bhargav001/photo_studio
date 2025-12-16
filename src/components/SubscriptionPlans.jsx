
import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Check, Star, Loader2, CreditCard } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

const SubscriptionPlans = () => {
  const { toast } = useToast();
  const { platformUser } = useAuth();
  const [plans, setPlans] = useState([]);
  const [currentSubscription, setCurrentSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processingPlanId, setProcessingPlanId] = useState(null);
  
  // Payment Modal State
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(false);

  useEffect(() => {
    // Dynamically load Razorpay script
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);

    if (platformUser) {
      fetchPlans();
      fetchCurrentSubscription();
    }
    
    return () => {
      document.body.removeChild(script);
    };
  }, [platformUser]);

  const fetchPlans = async () => {
    try {
      const { data, error } = await supabase
        .from('plans')
        .select('*')
        .eq('status', 'active')
        .order('price', { ascending: true });
      
      if (error) throw error;
      setPlans(data || []);
    } catch (error) {
      console.error("Error fetching plans:", error);
    }
  };

  const fetchCurrentSubscription = async () => {
    try {
      const { data, error } = await supabase
        .from('user_subscriptions')
        .select('*, plans(*)')
        .eq('user_id', platformUser.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      setCurrentSubscription(data);
    } catch (error) {
      console.error("Error fetching subscription:", error);
    } finally {
      setLoading(false);
    }
  };

  const initiatePayment = (plan) => {
    setSelectedPlan(plan);
    setIsPaymentModalOpen(true);
  };

  const handlePayment = async () => {
    if (!selectedPlan || !platformUser) return;
    
    setPaymentLoading(true);

    try {
      // 1. Create a dummy order/payment entry in our DB to track it
      // In a real backend, you'd call Razorpay Orders API here to get an order_id
      const amount = selectedPlan.price * 100; // Amount in paisa
      
      const options = {
        key: "rzp_test_ChangeThisToYourKey", // Replace with your actual Razorpay Key ID
        amount: amount,
        currency: "INR",
        name: "Poster Platform",
        description: `Upgrade to ${selectedPlan.plan_name}`,
        image: "https://via.placeholder.com/150", // Your logo
        handler: async function (response) {
          await handlePaymentSuccess(response, selectedPlan);
        },
        prefill: {
          name: platformUser.full_name || '',
          email: platformUser.email || '',
          contact: platformUser.mobile || ''
        },
        notes: {
          plan_id: selectedPlan.id,
          user_id: platformUser.id
        },
        theme: {
          color: "#9333ea"
        },
        modal: {
          ondismiss: function() {
            setPaymentLoading(false);
            toast({
               variant: "default",
               title: "Payment Cancelled", 
               description: "You cancelled the payment process."
            });
          }
        }
      };

      const rzp1 = new window.Razorpay(options);
      rzp1.on('payment.failed', function (response){
        setPaymentLoading(false);
        toast({
          variant: "destructive",
          title: "Payment Failed",
          description: response.error.description || "Something went wrong."
        });
      });
      
      rzp1.open();

    } catch (error) {
      console.error("Payment init error:", error);
      setPaymentLoading(false);
      toast({ variant: "destructive", title: "Error", description: "Could not initiate payment." });
    }
  };

  const handlePaymentSuccess = async (response, plan) => {
    try {
      // 1. Calculate validity
      let startDate = new Date();
      let endDate = null;
      if (plan.duration_days) {
        let end = new Date();
        end.setDate(end.getDate() + plan.duration_days);
        endDate = end.toISOString();
      }

      // 2. Insert into payments table
      const { data: paymentData, error: paymentError } = await supabase
        .from('payments')
        .insert([{
          user_id: platformUser.id,
          plan_id: plan.id,
          amount: plan.price,
          payment_id: response.razorpay_payment_id,
          payment_status: 'success',
          start_date: startDate.toISOString(),
          expiry_date: endDate
        }])
        .select()
        .single();

      if (paymentError) throw paymentError;

      // 3. Deactivate old subscription
      await supabase
          .from('user_subscriptions')
          .update({ is_active: false })
          .eq('user_id', platformUser.id);

      // 4. Create new subscription
      const { error: subError } = await supabase
        .from('user_subscriptions')
        .insert([{
          user_id: platformUser.id,
          plan_id: plan.id,
          start_date: startDate.toISOString(),
          end_date: endDate,
          downloads_used: 0,
          is_active: true
        }]);

      if (subError) throw subError;

      // 5. Update user status
      await supabase
        .from('platform_users')
        .update({ user_type: 'paid' })
        .eq('id', platformUser.id);

      // Success UI
      setIsPaymentModalOpen(false);
      setPaymentLoading(false);
      
      toast({
        title: "Upgrade Successful!",
        description: `You are now on the ${plan.plan_name} plan. Redirecting...`,
        duration: 3000,
      });

      // Show success modal/confetti? For now, redirect.
      setTimeout(() => {
        window.location.reload();
      }, 2000);

    } catch (error) {
      console.error("Post-payment error:", error);
      setPaymentLoading(false);
      toast({ 
        variant: "destructive", 
        title: "Activation Error", 
        description: "Payment successful but plan activation failed. Please contact support." 
      });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-white">Simple, Transparent Pricing</h2>
          <p className="text-gray-400">Choose the plan that best fits your needs</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {plans.map((plan, index) => {
            const isCurrentPlan = currentSubscription?.plan_id === plan.id;
            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className={`h-full border-slate-700 bg-slate-900/50 backdrop-blur-sm text-slate-100 flex flex-col ${isCurrentPlan ? 'ring-2 ring-purple-500' : ''}`}>
                  <CardHeader>
                    {isCurrentPlan && <Badge className="w-fit mb-2 bg-purple-500/20 text-purple-300 border-none">Current Plan</Badge>}
                    <CardTitle className="text-xl">{plan.plan_name}</CardTitle>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-3xl font-bold">₹{plan.price}</span>
                      <span className="text-sm text-slate-400">
                        {plan.duration_days ? `/ ${plan.duration_days} days` : '/ lifetime'}
                      </span>
                    </div>
                    <CardDescription className="text-slate-400">{plan.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1">
                    <ul className="space-y-3 pt-4">
                      {/* Limit Feature */}
                      <li className="flex items-center gap-2 text-sm">
                        <Check className="w-4 h-4 text-purple-400" />
                        {plan.is_unlimited ? (
                          <span className="font-semibold text-purple-300">Unlimited Downloads</span>
                        ) : (
                          <span><span className="font-semibold text-white">{plan.download_limit}</span> Downloads</span>
                        )}
                      </li>
                      
                      {/* Database Features */}
                      {plan.features && Array.isArray(plan.features) && plan.features.map((feature, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm text-slate-300">
                          <Check className="w-4 h-4 text-purple-400" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                  <CardFooter>
                    <Button 
                      className={`w-full ${isCurrentPlan ? 'bg-slate-700 cursor-not-allowed' : 'bg-purple-600 hover:bg-purple-700'}`}
                      disabled={isCurrentPlan || processingPlanId !== null}
                      onClick={() => initiatePayment(plan)}
                    >
                      {processingPlanId === plan.id ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</>
                      ) : isCurrentPlan ? (
                        "Active Plan"
                      ) : (
                        "Buy Now"
                      )}
                    </Button>
                  </CardFooter>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Payment Confirmation Modal */}
      <Dialog open={isPaymentModalOpen} onOpenChange={(open) => !paymentLoading && setIsPaymentModalOpen(open)}>
        <DialogContent className="sm:max-w-[425px] bg-slate-900 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle>Confirm Subscription</DialogTitle>
            <DialogDescription className="text-slate-400">
              Review your selected plan details before proceeding to payment.
            </DialogDescription>
          </DialogHeader>
          
          {selectedPlan && (
            <div className="py-4 space-y-4">
              <div className="bg-slate-800 p-4 rounded-lg space-y-3 border border-slate-700">
                <div className="flex justify-between items-center pb-2 border-b border-slate-700">
                  <span className="text-slate-400">Plan</span>
                  <span className="font-bold text-white text-lg">{selectedPlan.plan_name}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Validity</span>
                  <span className="text-white">{selectedPlan.duration_days ? `${selectedPlan.duration_days} Days` : 'Lifetime'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-400">Download Limit</span>
                  <span className="text-white">{selectedPlan.is_unlimited ? 'Unlimited' : selectedPlan.download_limit}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-700">
                  <span className="text-slate-400 font-medium">Total Amount</span>
                  <span className="text-purple-400 font-bold text-xl">₹{selectedPlan.price}</span>
                </div>
              </div>

              <div className="space-y-2 text-sm text-slate-500">
                <p className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500" /> Secure payment via Razorpay</p>
                <p className="flex items-center gap-2"><Check className="w-4 h-4 text-green-500" /> Instant activation</p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsPaymentModalOpen(false)} disabled={paymentLoading} className="border-slate-600 text-slate-300 hover:bg-slate-800">Cancel</Button>
            <Button onClick={handlePayment} disabled={paymentLoading} className="bg-purple-600 hover:bg-purple-700 text-white">
              {paymentLoading ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...</>
              ) : (
                <><CreditCard className="w-4 h-4 mr-2" /> Pay Now</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default SubscriptionPlans;

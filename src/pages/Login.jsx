
import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { LogIn, Mail, Lock } from 'lucide-react';
import { Helmet } from 'react-helmet';

const Login = () => {
  const navigate = useNavigate();
  const { signIn, user, platformUser, loading: authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Redirect if already logged in
  useEffect(() => {
    if (!authLoading && user) {
      // If platformUser is loaded, check role. If not yet loaded (but user is), default to user dashboard.
      if (platformUser?.user_type === 'admin') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/user/dashboard', { replace: true });
      }
    }
  }, [user, platformUser, authLoading, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    // Attempt sign in
    const { error } = await signIn(email, password);
    
    if (error) {
      setLoading(false);
      // Toast is already handled in AuthContext
    }
    // If success, the useEffect above will handle redirect
  };

  return (
    <>
      <Helmet>
        <title>Login - Poster Platform</title>
        <meta name="description" content="Login to your poster subscription account" />
      </Helmet>
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 shadow-2xl border border-white/20">
            <div className="text-center mb-8">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", duration: 0.5 }}
                className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full mb-4"
              >
                <LogIn className="w-8 h-8 text-white" />
              </motion.div>
              <h1 className="text-3xl font-bold text-white mb-2">Welcome Back</h1>
              <p className="text-gray-300">Sign in to access your posters</p>
              
              <div className="mt-4 p-3 bg-white/5 rounded-lg text-xs text-gray-400 border border-white/10 text-left">
                <p className="font-semibold mb-2 text-gray-300 border-b border-white/10 pb-1">Demo Accounts:</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="block text-gray-500 uppercase text-[10px] tracking-wider">Admin</span>
                    <span className="font-mono text-purple-300 cursor-pointer hover:text-white transition" onClick={() => { setEmail('admin@test.com'); setPassword('admin123'); }}>admin@test.com</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-gray-500 uppercase text-[10px] tracking-wider">Password</span>
                    <span className="font-mono text-purple-300">admin123</span>
                  </div>
                  <div>
                    <span className="block text-gray-500 uppercase text-[10px] tracking-wider">User</span>
                    <span className="font-mono text-purple-300 cursor-pointer hover:text-white transition" onClick={() => { setEmail('user@test.com'); setPassword('user123'); }}>user@test.com</span>
                  </div>
                  <div className="text-right">
                     <span className="block text-gray-500 uppercase text-[10px] tracking-wider">Password</span>
                    <span className="font-mono text-purple-300">user123</span>
                  </div>
                </div>
                <p className="mt-2 text-[10px] text-yellow-500/80 italic">
                  * If login fails, please click "Sign up" to create these accounts.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-200 mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 transition"
                    placeholder="your@email.com"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-200 mb-2">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-white/10 border border-white/20 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 transition"
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading || authLoading}
                className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-semibold py-3 rounded-lg transition-all transform hover:scale-105"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="mt-6 text-center">
              <p className="text-gray-300">
                Don't have an account?{' '}
                <Link to="/register" className="text-purple-400 hover:text-purple-300 font-semibold transition">
                  Sign up
                </Link>
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </>
  );
};

export default Login;

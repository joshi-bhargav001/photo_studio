
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import { useToast } from '@/components/ui/use-toast';

const AuthContext = createContext(undefined);

export const AuthProvider = ({ children }) => {
  const { toast } = useToast();
  const [user, setUser] = useState(null);
  const [platformUser, setPlatformUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchPlatformUser = useCallback(async (authUser) => {
    if (!authUser) {
      setPlatformUser(null);
      return;
    }

    try {
      // Changed from .single() to .maybeSingle() to prevent PGRST116 error
      // when the user exists in Auth but not yet in platform_users table
      const { data, error } = await supabase
        .from('platform_users')
        .select('*')
        .eq('auth_id', authUser.id)
        .maybeSingle();

      if (error) {
        console.error('Error fetching platform user:', error);
      }
      
      if (data) {
        setPlatformUser(data);
      } else {
        // If no profile found, we can treat them as a basic user or log it
        console.warn("User authenticated but no profile found in platform_users");
        setPlatformUser(null);
      }
    } catch (err) {
      console.error("Unexpected error fetching platform user:", err);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (mounted) {
          setUser(session?.user ?? null);
          if (session?.user) {
            await fetchPlatformUser(session.user);
          }
        }
      } catch (error) {
        console.error("Auth initialization error:", error);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (mounted) {
          setUser(session?.user ?? null);
          if (session?.user) {
            await fetchPlatformUser(session.user);
          } else {
            setPlatformUser(null);
          }
          setLoading(false);
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [fetchPlatformUser]);

  const signUp = async (email, password, fullName, userType = 'free') => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            user_type: userType,
          },
        },
      });

      if (error) throw error;

      if (data.user) {
        toast({
          title: "Success!",
          description: "Account created successfully. Please log in.",
        });
      }

      return { data, error: null };
    } catch (error) {
      console.error("Sign up error:", error);
      toast({
        variant: "destructive",
        title: "Sign up Failed",
        description: error.message || "An error occurred during sign up.",
      });
      return { error };
    }
  };

  const signIn = async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      toast({
        title: "Welcome back!",
        description: "Successfully logged in.",
      });

      return { data, error: null };
    } catch (error) {
      console.error("Sign in error:", error);
      
      let errorMessage = error.message;
      if (error.message === "Invalid login credentials") {
        errorMessage = "Invalid email or password. If this is a demo account, please try registering it first.";
      } else if (error.status === 500 || error.message.includes("Database error")) {
        errorMessage = "System error. Please try again later.";
      }

      toast({
        variant: "destructive",
        title: "Sign in Failed",
        description: errorMessage,
      });
      return { error };
    }
  };

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      setUser(null);
      setPlatformUser(null);
      
      toast({
        title: "Signed out",
        description: "Successfully logged out.",
      });

      return { error: null };
    } catch (error) {
      console.error("Sign out error:", error);
      toast({
        variant: "destructive",
        title: "Sign out Failed",
        description: error.message,
      });
      return { error };
    }
  };

  const value = {
    user,
    platformUser,
    loading,
    signUp,
    signIn,
    signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

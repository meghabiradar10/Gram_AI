import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Leaf, Mail, Lock, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { toast } from 'react-toastify';

const getLoginErrorMessage = (error) => {
    const code = error?.code || '';
    if (code === 'auth/invalid-credential' || code === 'auth/user-not-found' || code === 'auth/wrong-password') {
        return 'Invalid email or password.';
    }
    if (code === 'auth/too-many-requests') {
        return 'Too many login attempts. Please wait a moment and try again.';
    }
    if (code === 'auth/network-request-failed') {
        return 'Network error. Please check your connection and try again.';
    }
    return 'Login failed. Please try again.';
};

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { login, authError } = useAuth();
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        const trimmedEmail = email.trim();

        if (!trimmedEmail || !password) {
            return toast.error('Please enter your email and password.');
        }

        setIsSubmitting(true);
        try {
            await login(trimmedEmail, password);
            toast.success('Login Successful!');
            navigate('/');
        } catch (error) {
            toast.error(getLoginErrorMessage(error));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen w-full flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-8 relative overflow-hidden">
            {/* Animated Background Elements */}
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary-500/10 blur-[120px] rounded-full animate-pulse"></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-green-500/10 blur-[120px] rounded-full animate-pulse delay-700"></div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md"
            >
                <div className="text-center mb-8">
                    <div className="inline-flex p-3 bg-primary-600 rounded-2xl shadow-xl shadow-primary-600/30 mb-4 animate-float">
                        <Leaf className="text-white w-8 h-8" />
                    </div>
                    <h1 className="text-3xl font-bold bg-gradient-to-r from-primary-600 to-green-500 bg-clip-text text-transparent">GramAI</h1>
                    <p className="text-slate-500 dark:text-slate-400 mt-2 font-medium">Empowering Smart Villages with AI</p>
                </div>

                <div className="glass-card p-8 rounded-3xl">
                    {authError && (
                        <div className="mb-6 p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs font-medium text-red-600 dark:text-red-400">
                            {authError}
                        </div>
                    )}

                    <form onSubmit={handleLogin} className="space-y-6">
                        <div>
                            <label className="text-sm font-bold text-slate-500 mb-2 block">Email Address</label>
                            <div className="relative">
                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="you@example.com"
                                    autoComplete="email"
                                    className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="text-sm font-bold text-slate-500 mb-2 block">Password</label>
                            <div className="relative">
                                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
                                <input
                                    type="password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Enter your password"
                                    autoComplete="current-password"
                                    className="w-full pl-12 pr-4 py-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl focus:ring-2 focus:ring-primary-500 outline-none transition-all"
                                    required
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="btn-primary w-full py-4 flex items-center justify-center gap-2 text-lg disabled:opacity-70"
                        >
                            {isSubmitting ? (
                                <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            ) : (
                                <>Sign In <ArrowRight className="w-5 h-5" /></>
                            )}
                        </button>
                    </form>
                </div>

                <div className="text-center text-xs text-slate-500 mt-8">
                    <div className="space-y-4">
                        <p>Don't have an account? <span onClick={() => navigate('/register')} className="text-primary-600 font-bold cursor-pointer hover:underline">Register as Farmer</span></p>
                        <button
                            type="button"
                            onClick={() => navigate('/register')}
                            className="text-[10px] text-slate-400 uppercase tracking-widest font-black hover:text-primary-600 transition-colors"
                        >
                            Become a Service Provider
                        </button>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};

export default Login;

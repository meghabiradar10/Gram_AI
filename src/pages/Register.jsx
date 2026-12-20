import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { Leaf, User, ShieldCheck, ArrowRight } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';

const getRegisterErrorMessage = (error) => {
    const code = error?.code || '';
    if (code === 'auth/email-already-in-use') return 'An account with this email already exists.';
    if (code === 'auth/weak-password') return 'Password is too weak. Use at least 6 characters.';
    if (code === 'auth/invalid-email') return 'Please enter a valid email address.';
    if (code === 'auth/network-request-failed') return 'Network error. Please check your connection and try again.';
    return 'Could not create your profile, please try again';
};

const Register = () => {
    const [role, setRole] = useState('farmer');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { register } = useAuth();
    const navigate = useNavigate();

    const handleRegister = async (e) => {
        e.preventDefault();

        const trimmedName = name.trim();
        const trimmedEmail = email.trim();
        const trimmedPhone = phone.trim();

        if (!trimmedName || !trimmedEmail || !trimmedPhone || !password) {
            return toast.error('Please fill in all fields.');
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
            return toast.error('Please enter a valid email address.');
        }
        if (!/^\d{10}$/.test(trimmedPhone)) {
            return toast.error('Phone number must be exactly 10 digits.');
        }
        if (password.length < 6) {
            return toast.error('Password must be at least 6 characters.');
        }

        setIsSubmitting(true);
        try {
            await register({
                name: trimmedName,
                email: trimmedEmail,
                phone: trimmedPhone,
                password,
                role,
            });
            toast.success(`Account created as ${role}!`);
            navigate('/');
        } catch (error) {
            toast.error(getRegisterErrorMessage(error));
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-[40px] shadow-2xl overflow-hidden flex flex-col md:flex-row"
            >
                <div className="md:w-1/2 bg-primary-600 p-12 text-white flex flex-col justify-center">
                    <Leaf className="w-12 h-12 mb-6" />
                    <h2 className="text-4xl font-black mb-4">Join GramAI</h2>
                    <p className="opacity-80 leading-relaxed">Connect with thousands of farmers and service providers across Maharashtra. Get AI-powered insights and earn more.</p>
                </div>

                <div className="md:w-1/2 p-12">
                    <h3 className="text-2xl font-bold mb-8">Create Account</h3>
                    <form onSubmit={handleRegister} className="space-y-4">
                        <div className="space-y-3">
                            <label className="text-sm font-bold text-slate-500">Pick your role</label>
                            <div className="grid grid-cols-2 gap-4">
                                <button
                                    type="button"
                                    onClick={() => setRole('farmer')}
                                    className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${role === 'farmer' ? 'border-primary-600 bg-primary-50 dark:bg-primary-950/20 text-primary-600' : 'border-slate-100 dark:border-slate-800'}`}
                                >
                                    <User className="w-6 h-6" />
                                    <span className="text-xs font-bold">Farmer</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRole('provider')}
                                    className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${role === 'provider' ? 'border-primary-600 bg-primary-50 dark:bg-primary-950/20 text-primary-600' : 'border-slate-100 dark:border-slate-800'}`}
                                >
                                    <ShieldCheck className="w-6 h-6" />
                                    <span className="text-xs font-bold">Provider</span>
                                </button>
                            </div>
                        </div>

                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Full Name"
                            autoComplete="name"
                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl outline-none focus:ring-2 focus:ring-primary-600"
                            required
                        />
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Email Address"
                            autoComplete="email"
                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl outline-none focus:ring-2 focus:ring-primary-600"
                            required
                        />
                        <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="Phone Number (10 digits)"
                            autoComplete="tel"
                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl outline-none focus:ring-2 focus:ring-primary-600"
                            required
                        />
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Password (min 6 characters)"
                            autoComplete="new-password"
                            minLength={6}
                            className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 border-none rounded-2xl outline-none focus:ring-2 focus:ring-primary-600"
                            required
                        />

                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="btn-primary w-full py-4 flex items-center justify-center gap-2 disabled:opacity-70"
                        >
                            {isSubmitting ? (
                                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                            ) : (
                                <>Create Account <ArrowRight className="w-5 h-5" /></>
                            )}
                        </button>
                    </form>

                    <p className="mt-8 text-center text-sm text-slate-500">
                        Already have an account? <span onClick={() => navigate('/login')} className="text-primary-600 font-bold cursor-pointer hover:underline">Log In</span>
                    </p>
                </div>
            </motion.div>
        </div>
    );
};

export default Register;

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    TrendingUp,
    Users,
    Tractor,
    CreditCard,
    ArrowUpRight,
    ArrowDownRight,
    Clock,
    CheckCircle2,
    AlertCircle,
    Star,
    ShieldCheck
} from 'lucide-react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    Filler
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext';
import { toast } from 'react-toastify';
import { bookings } from '../data/mockDB';
import {
    subscribeProviderBookings,
    updateBookingStatus,
    normalizeBookingStatus,
    getBookingStatusLabel
} from '../services/bookingService';
import {
    subscribeProviderEquipments,
    calculateAverageRating
} from '../services/equipmentService';
import Skeleton from '../components/common/Skeleton';
import GpsMap from '../components/common/GpsMap';

import { useLanguage } from '../context/LanguageContext';

ChartJS.register(
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    BarElement,
    Title,
    Tooltip,
    Legend,
    ArcElement,
    Filler
);

const CountUp = ({ value }) => {
    const shouldSkipAnimation = typeof value === 'string' && /[./]/.test(value);
    const [count, setCount] = useState(0);
    const numericValue = !shouldSkipAnimation && typeof value === 'string'
        ? (parseInt(value.replace(/[^0-9]/g, ''), 10) || 0)
        : (typeof value === 'number' ? value : 0);
    const prefix = !shouldSkipAnimation && typeof value === 'string'
        ? (value.match(/^[^0-9]*/) ? value.match(/^[^0-9]*/)[0] : '')
        : '';
    const suffix = !shouldSkipAnimation && typeof value === 'string'
        ? (value.match(/[a-zA-Z%]*$/) ? value.match(/[a-zA-Z%]*$/)[0] : '')
        : '';

    useEffect(() => {
        if (shouldSkipAnimation) return;
        let start = 0;
        const duration = 2000;
        const increment = numericValue / (duration / 16);
        const timer = setInterval(() => {
            start += increment;
            if (start >= numericValue) {
                setCount(numericValue);
                clearInterval(timer);
            } else {
                setCount(Math.floor(start));
            }
        }, 16);
        return () => clearInterval(timer);
    }, [numericValue, shouldSkipAnimation]);

    if (shouldSkipAnimation) {
        return <span>{value}</span>;
    }

    return <span>{prefix}{count.toLocaleString()}{suffix}</span>;
};

// Real Weather API Hook (Open-Meteo)
const useWeather = () => {
    const [weather, setWeather] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchWeather = async () => {
            try {
                // Default to Maharashtra (Pune) coordinates if no GPS
                let lat = 18.5204;
                let long = 73.8567;

                // Try to get real location
                if ('geolocation' in navigator) {
                    await new Promise(resolve => {
                        navigator.geolocation.getCurrentPosition(
                            (pos) => {
                                lat = pos.coords.latitude;
                                long = pos.coords.longitude;
                                resolve();
                            },
                            () => resolve(), // Fallback on error
                            { timeout: 5000 }
                        );
                    });
                }

                const response = await fetch(
                    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${long}&current_weather=true`
                );
                if (!response.ok) {
                    throw new Error(`Weather API error: ${response.status}`);
                }
                const data = await response.json();

                setWeather({
                    temp: Math.round(data.current_weather.temperature),
                    condition: getWeatherCondition(data.current_weather.weathercode),
                    humidity: 75, // API doesn't give humidity in free tier easily, keeping static or estimating
                    wind: Math.round(data.current_weather.windspeed),
                    location: 'Live Loc' // We could use reverse geocoding here too if needed
                });
            } catch (err) {
                console.error("Weather Fetch Error", err);
                // Fallback mock
                setWeather({ temp: 30, condition: 'Sunny', humidity: 70, wind: 10, location: 'Maharashtra' });
            } finally {
                setLoading(false);
            }
        };
        fetchWeather();
    }, []);

    return { weather, loading };
};

const getWeatherCondition = (code) => {
    if (code <= 3) return 'Clear';
    if (code <= 48) return 'Cloudy';
    if (code <= 67) return 'Rainy';
    if (code <= 77) return 'Snow';
    return 'Stormy';
};

const StatCard = ({ title, value, icon, trend, color, loading }) => {
    const Icon = icon;
    return (
        <motion.div
            whileHover={{ y: -5 }}
            className="glass-card p-6 rounded-3xl"
        >
            {loading ? (
                <div className="space-y-4">
                    <Skeleton className="w-12 h-12" />
                    <Skeleton className="w-24 h-4" />
                    <Skeleton className="w-32 h-8" />
                </div>
            ) : (
                <>
                    <div className="flex items-start justify-between">
                        <div className={`p-3 rounded-2xl ${color}`}>
                            <Icon className="w-6 h-6 text-white" />
                        </div>
                        {trend && (
                            <span className={`flex items-center text-xs font-bold ${trend > 0 ? 'text-green-500' : 'text-red-500'}`}>
                                {trend > 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
                                {Math.abs(trend)}%
                            </span>
                        )}
                    </div>
                    <div className="mt-4">
                        <p className="text-slate-500 dark:text-slate-400 text-sm font-medium">{title}</p>
                        <h3 className="text-2xl font-bold mt-1">
                            <CountUp value={value} />
                        </h3>
                    </div>
                </>
            )}
        </motion.div>
    );
};

const FarmerDash = ({ user, loading, t, weather, weatherLoading, navigate }) => {
    const stats = [
        { title: 'Total Savings', value: '₹42,500', icon: CreditCard, trend: 12.5, color: 'bg-primary-600' },
        { title: 'Active Requests', value: '12', icon: Clock, trend: -5.2, color: 'bg-amber-600' },
        { title: 'AI Yield Report', value: '88%', icon: TrendingUp, trend: 8.4, color: 'bg-blue-600' },
        { title: 'Total Bookings', value: bookings.length.toString(), icon: Tractor, trend: 22.1, color: 'bg-green-600' },
    ];

    const lineData = {
        labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        datasets: [{
            label: 'Yield Prediction %',
            data: [65, 59, 80, 81, 56, 95],
            fill: true,
            borderColor: '#22c55e',
            backgroundColor: 'rgba(34, 197, 94, 0.1)',
            tension: 0.4,
        }]
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-black">{t('welcome')}, {user?.name || 'Farmer'}!</h2>
                    <p className="text-slate-500 font-medium">maharashtra</p>
                </div>
                <div className="flex items-center gap-3">
                    {weatherLoading ? (
                        <Skeleton className="w-32 h-10 rounded-xl" />
                    ) : (
                        <div className="flex items-center gap-2 bg-white dark:bg-slate-800 px-4 py-2 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
                            <span className="text-2xl">☀️</span>
                            <div>
                                <p className="text-xs font-bold uppercase text-slate-400">{weather.location}</p>
                                <p className="font-black text-slate-800 dark:text-white leading-none">{weather.temp}°C</p>
                            </div>
                        </div>
                    )}
                    <button onClick={() => navigate('/tractors')} className="btn-primary">+ {t('bookNow')}</button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((s, i) => <StatCard key={i} {...s} loading={loading} />)}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 glass-card p-8 rounded-[40px]">
                    <h4 className="text-xl font-bold mb-8">Yield Analysis (AI Sentinel)</h4>
                    <div className="h-[300px]">
                        <Line data={lineData} options={{ maintainAspectRatio: false }} />
                    </div>
                </div>
                <div className="glass-card p-8 rounded-[40px] border-l-8 border-red-500">
                    <h4 className="text-xl font-bold mb-6 flex items-center gap-2"><AlertCircle className="w-5 h-5 text-red-500" /> Critical Alerts</h4>
                    <div className="space-y-4">
                        <div className="p-4 bg-red-50 dark:bg-red-950/20 rounded-2xl">
                            <p className="text-xs font-bold text-red-600 uppercase mb-1">Pest Alert</p>
                            <p className="text-sm font-medium">Blight detected in nearby farms of Nashik. Spray fungicide immediately.</p>
                        </div>
                        <div className="p-4 bg-amber-50 dark:bg-amber-950/20 rounded-2xl">
                            <p className="text-xs font-bold text-amber-600 uppercase mb-1">Weather Alert</p>
                            <p className="text-sm font-medium">Heavy rainfall expected in next 24h. Safe storage of harvested paddy advised.</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Government Services & GPS Map */}
            <div className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h3 className="text-2xl font-black flex items-center gap-3">
                            <div className="p-2 bg-gradient-to-r from-green-600 to-emerald-600 rounded-xl">
                                <ShieldCheck className="w-6 h-6 text-white" />
                            </div>
                            Government Services & Location Map
                        </h3>
                        <p className="text-slate-500 dark:text-slate-400 font-medium mt-1">
                            Explore nearby government centers, soil health zones, and real-time agricultural data
                        </p>
                    </div>
                    <div className="flex items-center gap-2 bg-green-50 dark:bg-green-950/30 px-4 py-2 rounded-xl border border-green-200 dark:border-green-800">
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                        <span className="text-sm font-bold text-green-700 dark:text-green-400">7 Centers Active</span>
                    </div>
                </div>
                <GpsMap />
            </div>
        </div>
    );
};

const ProviderDash = ({ user, loading, navigate }) => {
    const providerId = user?.id;
    const [providerEquipments, setProviderEquipments] = useState([]);
    const [providerBookings, setProviderBookings] = useState([]);
    const [showHeatmap, setShowHeatmap] = useState(false);
    const [selectedBooking, setSelectedBooking] = useState(null);
    const [updatingBooking, setUpdatingBooking] = useState(false);

    useEffect(() => {
        if (!providerId) return;
        const unsubscribe = subscribeProviderBookings(
            providerId,
            (items) => setProviderBookings(items),
            () => {}
        );
        return unsubscribe;
    }, [providerId]);

    useEffect(() => {
        if (!providerId) return;
        const unsubscribe = subscribeProviderEquipments(
            providerId,
            (items) => setProviderEquipments(items),
            () => {}
        );
        return unsubscribe;
    }, [providerId]);

    // Dynamic metrics
    const totalRevenue = providerBookings
        .filter(b => normalizeBookingStatus(b.status) === 'COMPLETED' || b.paymentStatus === 'Paid')
        .reduce((sum, b) => sum + Number(b.amount || 0), 0);

    const pendingJobsCount = providerBookings
        .filter(b => {
            const st = normalizeBookingStatus(b.status);
            return st === 'PENDING' || st === 'IN PROGRESS' || st === 'WORK FINISHED';
        }).length;

    const liveSelectedBooking = selectedBooking
        ? (providerBookings.find(b => b.id === selectedBooking.id) || selectedBooking)
        : null;

    const activeUnitsCount = providerEquipments.filter(e => e.availability).length;

    const avgFleetRating = calculateAverageRating(providerEquipments);

    const stats = [
        {
            title: 'Total Revenue',
            value: `₹${totalRevenue.toLocaleString()}`,
            icon: CreditCard,
            color: 'bg-green-600'
        },
        {
            title: 'Pending Jobs',
            value: String(pendingJobsCount).padStart(2, '0'),
            icon: Clock,
            color: 'bg-amber-600'
        },
        {
            title: 'Fleet Rating',
            value: `${avgFleetRating}/5`,
            icon: Star,
            color: 'bg-blue-600'
        },
        {
            title: 'Active Units',
            value: String(activeUnitsCount).padStart(2, '0'),
            icon: Tractor,
            color: 'bg-primary-600'
        },
    ];

    const handleQuickStatus = async (bookingId, status, bookingObj) => {
        if (updatingBooking) return;
        const normalizedTarget = normalizeBookingStatus(status);
        if (normalizedTarget === 'COMPLETED') {
            toast.info('Farmer confirms completion after work is marked finished.');
            return;
        }
        if (normalizedTarget === 'IN PROGRESS' && !['wallet', 'cash', 'credit'].includes(bookingObj?.paymentMode)) {
            toast.info('Waiting for farmer to select a payment method before starting work.');
            return;
        }
        setUpdatingBooking(true);
        try {
            await updateBookingStatus(bookingId, normalizedTarget);
            toast.success(`Booking status updated to ${getBookingStatusLabel(normalizedTarget)}`);
        } catch (err) {
            toast.error(err?.message || 'Failed to update booking status');
        } finally {
            setUpdatingBooking(false);
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-black">Provider Hub | {user?.name || 'Partner'}</h2>
                    <p className="text-slate-500 font-medium">Monitoring your service requests across Maharashtra.</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setShowHeatmap(!showHeatmap)}
                        className="btn-primary flex items-center gap-2"
                    >
                        {showHeatmap ? 'Hide Booking Heatmap' : 'View Booking Heatmap'}
                    </button>
                    <button
                        onClick={() => navigate('/provider-hub')}
                        className="btn-secondary"
                    >
                        Manage Fleet
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {stats.map((s, i) => <StatCard key={i} {...s} loading={loading} />)}
            </div>

            {/* Interactive Heatmap Section when toggled */}
            {showHeatmap && (
                <div className="glass-card p-6 rounded-[36px] space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h4 className="text-lg font-bold">Booking Demand & Deployment Heatmap</h4>
                            <p className="text-xs text-slate-500">Live coordinates of your active equipment assignments</p>
                        </div>
                        <button
                            onClick={() => setShowHeatmap(false)}
                            className="text-xs font-bold text-slate-400 hover:text-slate-600"
                        >
                            Close
                        </button>
                    </div>
                    <div className="h-[360px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
                        <GpsMap />
                    </div>
                </div>
            )}

            <div className="glass-card p-8 rounded-[40px]">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h4 className="text-xl font-bold">Incoming Assignments</h4>
                        <p className="text-xs text-slate-400 mt-0.5">
                            Real-time booking requests assigned to {user?.name}
                        </p>
                    </div>
                    <button
                        onClick={() => navigate('/provider-hub')}
                        className="text-xs font-bold text-primary-600 hover:underline"
                    >
                        View All in Hub →
                    </button>
                </div>

                {providerBookings.length === 0 ? (
                    <div className="text-center py-12">
                        <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-slate-400 mx-auto mb-3">
                            <Clock className="w-8 h-8 opacity-40" />
                        </div>
                        <h5 className="font-bold text-slate-700 dark:text-slate-200">No incoming assignments yet</h5>
                        <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                            When farmers in your region book your tractors or implements, assignments will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {providerBookings.slice(0, 5).map((b) => {
                            const normStatus = normalizeBookingStatus(b.status);
                            return (
                            <div
                                key={b.id}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 bg-slate-50 dark:bg-slate-800/20 rounded-3xl border border-slate-100 dark:border-slate-800 hover:border-primary-200 dark:hover:border-primary-900 transition-all"
                            >
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 rounded-2xl bg-primary-100 dark:bg-primary-950/30 flex items-center justify-center text-primary-600 font-black shrink-0">
                                        {b.farmerName ? b.farmerName[0] : 'F'}
                                    </div>
                                    <div>
                                        <p className="font-bold text-slate-900 dark:text-white">
                                            {b.farmerName}
                                        </p>
                                        <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                                            <span>{b.equipmentName}</span> • <span>{b.location}</span> • <span>{new Date(b.createdAt || b.date).toLocaleDateString()}</span>
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-6">
                                    <div className="text-right">
                                        <p className="font-black text-lg text-slate-900 dark:text-white">
                                            ₹{b.amount}
                                        </p>
                                        <p
                                            className={`text-[10px] font-black uppercase ${
                                                normStatus === 'COMPLETED'
                                                    ? 'text-green-600'
                                                    : normStatus === 'WORK FINISHED'
                                                    ? 'text-purple-600'
                                                    : normStatus === 'IN PROGRESS'
                                                    ? 'text-blue-600'
                                                    : normStatus === 'ACCEPTED'
                                                    ? 'text-emerald-600'
                                                    : normStatus === 'PENDING'
                                                    ? 'text-amber-500'
                                                    : 'text-red-500'
                                            }`}
                                        >
                                            {getBookingStatusLabel(b.status)}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {normStatus === 'PENDING' && (
                                            <>
                                                <button
                                                    disabled={updatingBooking}
                                                    onClick={() => handleQuickStatus(b.id, 'ACCEPTED', b)}
                                                    className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-60"
                                                >
                                                    Accept
                                                </button>
                                                <button
                                                    disabled={updatingBooking}
                                                    onClick={() => handleQuickStatus(b.id, 'REJECTED', b)}
                                                    className="px-3 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:bg-rose-950/30 rounded-xl text-xs font-bold transition-all disabled:opacity-60"
                                                >
                                                    Reject
                                                </button>
                                            </>
                                        )}
                                        {normStatus === 'ACCEPTED' && (
                                            <button
                                                disabled={updatingBooking || !['wallet', 'cash', 'credit'].includes(b.paymentMode)}
                                                onClick={() => handleQuickStatus(b.id, 'IN PROGRESS', b)}
                                                className="px-3 py-1.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                                            >
                                                {['wallet', 'cash', 'credit'].includes(b.paymentMode) ? 'Start' : 'Awaiting Payment'}
                                            </button>
                                        )}
                                        <button
                                            onClick={() => setSelectedBooking(b)}
                                            className="btn-secondary px-4 py-2 text-xs font-bold"
                                        >
                                            Manage
                                        </button>
                                    </div>
                                </div>
                            </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Quick Manage Modal on Dashboard */}
            {liveSelectedBooking && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={() => setSelectedBooking(null)}
                    />
                    <div className="relative bg-white dark:bg-slate-900 rounded-[36px] p-8 w-full max-w-md shadow-2xl space-y-6">
                        <div className="flex items-center justify-between">
                            <h3 className="text-xl font-black">Manage Assignment</h3>
                            <button
                                onClick={() => setSelectedBooking(null)}
                                className="text-slate-400 hover:text-slate-600 text-xl font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl space-y-2 text-sm">
                            <p className="flex justify-between">
                                <span className="text-slate-400">Farmer:</span>
                                <span className="font-bold">{liveSelectedBooking.farmerName}</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-slate-400">Phone:</span>
                                <span className="font-bold">{liveSelectedBooking.farmerPhone || 'N/A'}</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-slate-400">Equipment:</span>
                                <span className="font-bold">{liveSelectedBooking.equipmentName}</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-slate-400">Location:</span>
                                <span className="font-bold">{liveSelectedBooking.location}</span>
                            </p>
                            <p className="flex justify-between">
                                <span className="text-slate-400">Current Status:</span>
                                <span className="font-bold text-primary-600 uppercase">{getBookingStatusLabel(liveSelectedBooking.status)}</span>
                            </p>
                            <p className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                                <span className="font-bold">Total Amount:</span>
                                <span className="font-black text-green-600 text-base">₹{liveSelectedBooking.amount}</span>
                            </p>
                        </div>

                        <div className="space-y-2">
                            <p className="text-xs font-bold text-slate-400 uppercase">Change Status:</p>
                            <div className="grid grid-cols-2 gap-2">
                                {(() => {
                                    const current = normalizeBookingStatus(liveSelectedBooking.status);
                                    const hasPaymentMode = ['wallet', 'cash', 'credit'].includes(liveSelectedBooking.paymentMode);
                                    const nextOptions = current === 'PENDING'
                                        ? ['ACCEPTED', 'REJECTED']
                                        : current === 'ACCEPTED'
                                        ? ['IN PROGRESS']
                                        : current === 'IN PROGRESS'
                                        ? ['WORK FINISHED']
                                        : [];
                                    if (nextOptions.length === 0) {
                                        return (
                                            <p className="col-span-2 text-xs text-slate-400">
                                                {current === 'WORK FINISHED'
                                                    ? 'Awaiting farmer confirmation and payment.'
                                                    : `No further transitions available for ${getBookingStatusLabel(current)} bookings.`}
                                            </p>
                                        );
                                    }
                                    return nextOptions.map((st) => (
                                        <button
                                            key={st}
                                            disabled={updatingBooking || (st === 'IN PROGRESS' && !hasPaymentMode)}
                                            onClick={() => {
                                                handleQuickStatus(liveSelectedBooking.id, st, liveSelectedBooking);
                                                setSelectedBooking(null);
                                            }}
                                            className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-primary-50 dark:hover:bg-primary-950/20 text-xs font-bold transition-all text-center disabled:opacity-60 disabled:cursor-not-allowed"
                                        >
                                            {st === 'IN PROGRESS' && !hasPaymentMode ? 'Awaiting Payment Choice' : `Mark ${getBookingStatusLabel(st)}`}
                                        </button>
                                    ));
                                })()}
                            </div>
                        </div>

                        <button
                            onClick={() => {
                                setSelectedBooking(null);
                                navigate('/provider-hub');
                            }}
                            className="btn-primary w-full py-3 text-sm"
                        >
                            Open Full Provider Hub
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

const AdminDash = ({ loading }) => {
    const [trafficWidths] = useState(() => Array.from({ length: 4 }, () => Math.random() * 100));
    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div>
                <h2 className="text-3xl font-black">Command Center</h2>
                <p className="text-slate-500 font-medium">System Health: <span className="text-green-500">99.9% Operational</span></p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard title="Platform Revenue" value="₹12.4M" icon={CreditCard} trend={18.5} color="bg-blue-600" loading={loading} />
                <StatCard title="Total Farmers" value="1.2k" icon={Users} trend={12.4} color="bg-primary-600" loading={loading} />
                <StatCard title="System Tickets" value="05" icon={AlertCircle} trend={-65.0} color="bg-red-600" loading={loading} />
                <StatCard title="Total Transactions" value="8,902" icon={TrendingUp} trend={45.2} color="bg-green-600" loading={loading} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="glass-card p-8 rounded-[40px]">
                    <h4 className="text-xl font-bold mb-8">Role Distribution</h4>
                    <div className="h-[300px] flex items-center justify-center">
                        <Doughnut
                            data={{
                                labels: ['Farmers', 'Providers', 'Admins'],
                                datasets: [{
                                    data: [70, 25, 5],
                                    backgroundColor: ['#16a34a', '#3b82f6', '#ef4444']
                                }]
                            }}
                            options={{ maintainAspectRatio: false }}
                        />
                    </div>
                </div>
                <div className="glass-card p-8 rounded-[40px]">
                    <h4 className="text-xl font-bold mb-8">Sample Traffic (Demo)</h4>
                    <div className="space-y-6">
                        {trafficWidths.map((width, i) => (
                            <div key={i} className="flex items-center justify-between">
                                <span className="text-sm font-bold opacity-70">Zone {i + i * 2}</span>
                                <div className="flex-1 mx-8 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${width}%` }}
                                        className="h-full bg-blue-500"
                                    />
                                </div>
                                <span className="text-xs font-bold">Stable</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

const Dashboard = () => {
    const { user } = useAuth();
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const { weather, loading: weatherLoading } = useWeather();

    useEffect(() => {
        const timer = setTimeout(() => setLoading(false), 2000);
        return () => clearTimeout(timer);
    }, []);

    if (user?.role === 'provider') return <ProviderDash user={user} loading={loading} navigate={navigate} />;
    if (user?.role === 'admin' || user?.role === 'superadmin') return <AdminDash loading={loading} />;
    return <FarmerDash user={user} loading={loading} t={t} weather={weather} weatherLoading={weatherLoading} navigate={navigate} />;
};

export default Dashboard;

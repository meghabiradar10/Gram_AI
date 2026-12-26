import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
    Bell,
    CheckCircle2,
    Info,
    AlertTriangle,
    XCircle,
    Clock,
    Trash2,
    ArrowRight
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import {
    subscribeNotifications,
    markNotificationAsRead,
    clearAllNotifications
} from '../services/notificationService';

const Notifications = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [notificationsList, setNotificationsList] = useState([]);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!user?.id) return;
        const unsubscribe = subscribeNotifications(
            user.id,
            (items) => setNotificationsList(items),
            (err) => toast.error(err?.message || 'Failed to load notifications')
        );
        return unsubscribe;
    }, [user?.id]);

    const handleClearAll = async () => {
        if (!user?.id || busy) return;
        setBusy(true);
        try {
            await clearAllNotifications(user.id);
            toast.info("All notifications cleared.");
        } catch (err) {
            toast.error(err?.message || "Failed to clear notifications");
        } finally {
            setBusy(false);
        }
    };

    const handleNotificationClick = async (notif) => {
        if (busy) return;
        try {
            if (!notif.read) {
                await markNotificationAsRead(notif.id);
            }
        } catch (err) {
            toast.error(err?.message || "Failed to update notification");
        }

        const rawLink = typeof notif.link === 'string' ? notif.link.trim() : '';
        const isSafeInternalLink = rawLink.startsWith('/') && !rawLink.startsWith('//');
        const linkPath = isSafeInternalLink ? rawLink.split('?')[0].split('#')[0] : '';
        const rawBookingId = typeof notif.bookingId === 'string' ? notif.bookingId.trim() : '';
        const isValidBookingId = rawBookingId.length > 0 && rawBookingId.length <= 128 && !/[/?#]/.test(rawBookingId);
        const isBookingRoute = linkPath === '/tractors' || linkPath === '/provider-hub';
        const isBookingTitle = /booking|work finished|service started|service completed/i.test(String(notif.title || ''));

        if (isBookingRoute) {
            if (linkPath === '/provider-hub' && user?.role !== 'provider') {
                toast.error('You do not have permission to view provider booking details.');
                return;
            }
            if (linkPath === '/tractors' && user?.role === 'provider') {
                toast.error('This notification is intended for a farmer booking view.');
                return;
            }
            if (!isValidBookingId) {
                toast.error('Booking details are unavailable for this notification.');
                return;
            }
            navigate(`${linkPath}?bookingId=${encodeURIComponent(rawBookingId)}`);
            return;
        }

        if (isSafeInternalLink) {
            navigate(rawLink);
            return;
        }

        if (isValidBookingId) {
            const targetRoute = user?.role === 'provider' ? '/provider-hub' : '/tractors';
            navigate(`${targetRoute}?bookingId=${encodeURIComponent(rawBookingId)}`);
            return;
        }

        if (isBookingTitle) {
            toast.error('Booking details are unavailable for this notification.');
            return;
        }

        toast.info('No linked page is available for this notification.');
    };

    return (
        <div className="max-w-3xl mx-auto space-y-8 pb-12">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-black">Notifications</h2>
                    <p className="text-slate-500 font-medium">
                        Showing updates for {user?.name} ({user?.role?.toUpperCase()})
                    </p>
                </div>
                {notificationsList.length > 0 && (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={handleClearAll}
                        className="text-sm font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 px-4 py-2 rounded-xl transition-all flex items-center gap-2 disabled:opacity-60"
                    >
                        <Trash2 className="w-4 h-4" /> Clear All
                    </button>
                )}
            </div>

            {notificationsList.length === 0 ? (
                <div className="glass-card p-16 rounded-[40px] text-center flex flex-col items-center justify-center">
                    <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-3xl flex items-center justify-center text-slate-400 mb-4">
                        <Bell className="w-8 h-8 opacity-50" />
                    </div>
                    <h4 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                        No notifications yet
                    </h4>
                    <p className="text-xs text-slate-400 max-w-sm mt-1">
                        {user?.role === 'provider'
                            ? "Booking requests, rental payments received, and equipment status updates will appear here."
                            : "Booking confirmations, tractor arrivals, and farm alerts will appear here."}
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {notificationsList.map((notif, i) => (
                        <motion.div
                            key={notif.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.04 }}
                            onClick={() => handleNotificationClick(notif)}
                            className={`glass-card p-6 rounded-[32px] flex items-start gap-4 border-l-[8px] cursor-pointer hover:shadow-xl transition-all ${
                                notif.type === 'success'
                                    ? 'border-primary-500 hover:border-primary-600'
                                    : notif.type === 'info'
                                    ? 'border-blue-500 hover:border-blue-600'
                                    : notif.type === 'warning'
                                    ? 'border-amber-500 hover:border-amber-600'
                                    : 'border-red-500 hover:border-red-600'
                            } ${!notif.read ? 'bg-primary-50/20 dark:bg-primary-950/10' : ''}`}
                        >
                            <div
                                className={`p-3 rounded-2xl shrink-0 ${
                                    notif.type === 'success'
                                        ? 'bg-primary-100 text-primary-600 dark:bg-primary-950/40 dark:text-primary-400'
                                        : notif.type === 'info'
                                        ? 'bg-blue-100 text-blue-600 dark:bg-blue-950/40 dark:text-blue-400'
                                        : notif.type === 'warning'
                                        ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400'
                                        : 'bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                                }`}
                            >
                                {notif.type === 'success' && <CheckCircle2 className="w-6 h-6" />}
                                {notif.type === 'info' && <Info className="w-6 h-6" />}
                                {notif.type === 'warning' && <AlertTriangle className="w-6 h-6" />}
                                {notif.type === 'error' && <XCircle className="w-6 h-6" />}
                            </div>

                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-4 mb-1">
                                    <h4 className="font-bold text-base md:text-lg truncate">{notif.title}</h4>
                                    <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md flex items-center gap-1 shrink-0">
                                        <Clock className="w-3 h-3" />
                                        {new Date(notif.createdAt || notif.time).toLocaleDateString([], { month: 'short', day: 'numeric' })},{' '}
                                        {new Date(notif.createdAt || notif.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                </div>
                                <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                                    {notif.message}
                                </p>
                                <div className="mt-3 flex items-center justify-between">
                                    {!notif.read ? (
                                        <div className="flex items-center">
                                            <span className="w-2 h-2 bg-primary-600 rounded-full inline-block animate-pulse mr-1.5"></span>
                                            <span className="text-[10px] font-bold text-primary-600 uppercase tracking-widest">
                                                New
                                            </span>
                                        </div>
                                    ) : (
                                        <span className="text-[10px] text-slate-400">Read</span>
                                    )}
                                    <span className="text-xs font-bold text-primary-600 flex items-center gap-1 hover:underline">
                                        View Details <ArrowRight className="w-3 h-3" />
                                    </span>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Notifications;

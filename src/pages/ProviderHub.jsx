import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Tractor,
    Clock,
    CheckCircle2,
    XCircle,
    Plus,
    Settings,
    TrendingUp,
    Users,
    MapPin,
    Smartphone,
    Star,
    DollarSign,
    AlertCircle,
    Edit3,
    Trash2,
    Calendar,
    Phone,
    ShieldCheck,
    Layers,
    Search,
    Filter,
    ArrowRight,
    Play
} from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import {
    subscribeProviderBookings,
    updateBookingStatus,
    normalizeBookingStatus,
    getBookingStatusLabel
} from '../services/bookingService';
import {
    subscribeProviderEquipments,
    addEquipment,
    updateEquipment,
    toggleEquipmentAvailability,
    deleteEquipment,
    addSampleFleet,
    calculateAverageRating,
    EQUIPMENT_PLACEHOLDER_IMG,
    PRESET_IMAGES
} from '../services/equipmentService';
import GpsMap from '../components/common/GpsMap';

const ProviderHub = () => {
    const { user } = useAuth();

    const providerId = user?.id;
    const [searchParams, setSearchParams] = useSearchParams();
    const rawBookingParam = (searchParams.get('bookingId') || '').trim();
    const deepLinkBookingId = rawBookingParam.length > 0 && rawBookingParam.length <= 128 && !/[/?#]/.test(rawBookingParam)
        ? rawBookingParam
        : '';
    const invalidBookingParam = rawBookingParam.length > 0 && !deepLinkBookingId;

    // State
    const [activeTab, setActiveTab] = useState('fleet'); // 'fleet' | 'bookings' | 'map'
    const [equipments, setEquipments] = useState([]);
    const [bookingsList, setBookingsList] = useState([]);
    const [bookingsLoaded, setBookingsLoaded] = useState(false);
    const [bookingFilter, setBookingFilter] = useState('ALL'); // 'ALL' | 'PENDING' | 'ACCEPTED' | 'IN PROGRESS' | 'WORK FINISHED' | 'COMPLETED' | 'REJECTED'
    const [searchQuery, setSearchQuery] = useState('');

    // Modals
    const [showAddModal, setShowAddModal] = useState(false);
    const [editingEquipment, setEditingEquipment] = useState(null);
    const [selectedBookingDetails, setSelectedBookingDetails] = useState(null);

    const clearBookingParam = useCallback(() => {
        if (!searchParams.has('bookingId')) return;
        const next = new URLSearchParams(searchParams);
        next.delete('bookingId');
        setSearchParams(next, { replace: true });
    }, [searchParams, setSearchParams]);

    const urlMatchedBooking = useMemo(() => (
        deepLinkBookingId ? (bookingsList.find(b => b.id === deepLinkBookingId) || null) : null
    ), [bookingsList, deepLinkBookingId]);

    const liveSelectedBooking = useMemo(() => (
        selectedBookingDetails
            ? (bookingsList.find(b => b.id === selectedBookingDetails.id) || selectedBookingDetails)
            : urlMatchedBooking
    ), [bookingsList, selectedBookingDetails, urlMatchedBooking]);

    const closeBookingDetails = () => {
        setSelectedBookingDetails(null);
        clearBookingParam();
    };

    // Form State
    const [formName, setFormName] = useState('');
    const [formCategory, setFormCategory] = useState('Tractor');
    const [formHp, setFormHp] = useState('45 HP');
    const [formPrice, setFormPrice] = useState('750');
    const [formPriceUnit, setFormPriceUnit] = useState('per hour');
    const [formLocation, setFormLocation] = useState('Kothrud, Pune');
    const [formDesc, setFormDesc] = useState('');
    const [formImg, setFormImg] = useState(PRESET_IMAGES[0].url);
    const [formAvailable, setFormAvailable] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (!providerId) return;
        const unsubscribe = subscribeProviderBookings(
            providerId,
            (items) => {
                setBookingsList(items);
                setBookingsLoaded(true);
            },
            (err) => {
                setBookingsLoaded(true);
                toast.error(err?.message || 'Failed to load bookings');
            }
        );
        return unsubscribe;
    }, [providerId]);

    useEffect(() => {
        if (invalidBookingParam) {
            toast.error('Invalid booking link.');
            clearBookingParam();
            return;
        }
        if (deepLinkBookingId && bookingsLoaded && !urlMatchedBooking) {
            toast.error('Booking not found or no longer available.');
            clearBookingParam();
        }
    }, [invalidBookingParam, deepLinkBookingId, bookingsLoaded, urlMatchedBooking, clearBookingParam]);

    useEffect(() => {
        if (!providerId) return;
        const unsubscribe = subscribeProviderEquipments(
            providerId,
            (items) => setEquipments(items),
            (err) => toast.error(err?.message || 'Failed to load equipment fleet')
        );
        return unsubscribe;
    }, [providerId]);

    // Metrics
    const totalEarnings = useMemo(() => {
        return bookingsList
            .filter(b => normalizeBookingStatus(b.status) === 'COMPLETED' || b.paymentStatus === 'Paid')
            .reduce((sum, b) => sum + Number(b.amount || 0), 0);
    }, [bookingsList]);

    const activeFleetCount = useMemo(() => {
        return equipments.filter(e => e.availability).length;
    }, [equipments]);

    const pendingJobsCount = useMemo(() => {
        return bookingsList.filter(b => {
            const st = normalizeBookingStatus(b.status);
            return st === 'PENDING' || st === 'IN PROGRESS' || st === 'WORK FINISHED';
        }).length;
    }, [bookingsList]);

    const avgRating = useMemo(() => {
        return calculateAverageRating(equipments);
    }, [equipments]);

    // Handle Add / Edit
    const openAddModal = () => {
        setEditingEquipment(null);
        setFormName('');
        setFormCategory('Tractor');
        setFormHp('45 HP');
        setFormPrice('750');
        setFormPriceUnit('per hour');
        setFormLocation(user?.village || 'Kothrud, Pune');
        setFormDesc('');
        setFormImg(PRESET_IMAGES[0].url);
        setFormAvailable(true);
        setShowAddModal(true);
    };

    const openEditModal = (eq) => {
        setEditingEquipment(eq);
        setFormName(eq.name);
        setFormCategory(eq.category || 'Tractor');
        setFormHp(eq.hp || '45 HP');
        setFormPrice(eq.pricePerHour.toString());
        setFormPriceUnit(eq.priceUnit || 'per hour');
        setFormLocation(eq.location || 'Pune');
        setFormDesc(eq.description || '');
        setFormImg(eq.img || PRESET_IMAGES[0].url);
        setFormAvailable(eq.availability !== false);
        setShowAddModal(true);
    };

    const handleSaveEquipment = async (e) => {
        e.preventDefault();
        if (saving) return;
        const trimmedName = formName.trim();
        if (!trimmedName) return toast.error("Please enter equipment name");
        if (trimmedName.length > 100) return toast.error("Equipment name must be 100 characters or fewer");
        const parsedPrice = Number(formPrice);
        if (!formPrice || Number.isNaN(parsedPrice) || parsedPrice <= 0 || parsedPrice > 100000) {
            return toast.error("Please enter valid price (₹1 - ₹1,00,000)");
        }
        if (!user?.id) return toast.error("Please sign in to manage equipment");

        setSaving(true);
        try {
            if (editingEquipment) {
                await updateEquipment(editingEquipment.id, {
                    name: trimmedName,
                    category: formCategory,
                    hp: formHp,
                    pricePerHour: parsedPrice,
                    priceUnit: formPriceUnit,
                    location: formLocation,
                    description: formDesc,
                    img: formImg,
                    availability: formAvailable,
                    status: formAvailable ? 'Ready' : 'Maintenance'
                });
                toast.success("Equipment details updated successfully!");
            } else {
                await addEquipment(
                    {
                        id: user.id,
                        name: user.name || 'Provider',
                        phone: user.phone || ''
                    },
                    {
                        name: trimmedName,
                        category: formCategory,
                        hp: formHp,
                        pricePerHour: parsedPrice,
                        priceUnit: formPriceUnit,
                        availability: formAvailable,
                        location: formLocation,
                        description: formDesc || `${formHp} agricultural ${formCategory} available for rent in ${formLocation}.`,
                        img: formImg,
                        rating: 4.8,
                        reviewsCount: 0
                    }
                );
                toast.success("New equipment registered and listed for rental!");
            }
            setShowAddModal(false);
        } catch (err) {
            toast.error(err?.message || "Failed to save equipment");
        } finally {
            setSaving(false);
        }
    };

    const handleToggleAvailability = async (eqId, currentAvailability) => {
        if (saving) return;
        setSaving(true);
        try {
            const nextAvailability = await toggleEquipmentAvailability(eqId, currentAvailability);
            toast.info(`Equipment marked as ${nextAvailability ? 'Available' : 'Unavailable'}`);
        } catch (err) {
            toast.error(err?.message || "Failed to update availability");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (eqId, name) => {
        if (saving) return;
        if (!window.confirm(`Are you sure you want to remove "${name}" from your fleet?`)) return;
        setSaving(true);
        try {
            await deleteEquipment(eqId);
            toast.success("Equipment removed from fleet.");
        } catch (err) {
            toast.error(err?.message || "Failed to delete equipment");
        } finally {
            setSaving(false);
        }
    };

    const handleAddSampleFleet = async () => {
        if (saving) return;
        if (!user?.id) return toast.error("Please sign in to add sample equipment");
        setSaving(true);
        try {
            await addSampleFleet({
                id: user.id,
                name: user.name || 'Provider',
                phone: user.phone || ''
            });
            toast.success("Sample equipment fleet added!");
        } catch (err) {
            toast.error(err?.message || "Failed to add sample fleet");
        } finally {
            setSaving(false);
        }
    };

    // Booking Status Operations
    const handleUpdateBookingStatus = async (bookingId, newStatus, bookingObj) => {
        if (saving) return;
        const normalizedTarget = normalizeBookingStatus(newStatus);
        if (normalizedTarget === 'COMPLETED') {
            toast.info('Farmer confirms completion after work is marked finished.');
            return;
        }
        if (normalizedTarget === 'IN PROGRESS' && !['wallet', 'cash', 'credit'].includes(bookingObj?.paymentMode)) {
            toast.info('Waiting for farmer to select a payment method before starting work.');
            return;
        }
        setSaving(true);
        try {
            await updateBookingStatus(bookingId, normalizedTarget);
            toast.success(`Booking status changed to: ${getBookingStatusLabel(normalizedTarget)}`);
            if (selectedBookingDetails?.id === bookingId) {
                setSelectedBookingDetails(prev => prev ? { ...prev, status: normalizedTarget } : null);
            }
        } catch (err) {
            toast.error(err?.message || 'Failed to update booking status');
        } finally {
            setSaving(false);
        }
    };

    // Filtered bookings
    const filteredBookings = useMemo(() => {
        return bookingsList.filter(b => {
            const matchesFilter = bookingFilter === 'ALL' || normalizeBookingStatus(b.status) === bookingFilter;
            const matchesSearch = searchQuery.trim() === '' ||
                (b.farmerName && b.farmerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
                (b.equipmentName && b.equipmentName.toLowerCase().includes(searchQuery.toLowerCase())) ||
                (b.id && b.id.toLowerCase().includes(searchQuery.toLowerCase()));
            return matchesFilter && matchesSearch;
        });
    }, [bookingsList, bookingFilter, searchQuery]);

    return (
        <div className="space-y-8 pb-16">
            {/* Top Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <div className="flex items-center gap-3">
                        <h2 className="text-3xl font-black">Provider Hub</h2>
                        <span className="bg-primary-100 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 text-xs font-bold px-3 py-1 rounded-full border border-primary-200 dark:border-primary-800">
                            {user?.name || 'Partner Fleet'}
                        </span>
                    </div>
                    <p className="text-slate-500 font-medium mt-1">
                        Manage your equipment fleet, monitor rental pricing, and schedule incoming bookings.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={openAddModal}
                        className="btn-primary flex items-center gap-2 shadow-lg shadow-primary-600/20"
                    >
                        <Plus className="w-5 h-5" /> Add Equipment
                    </button>
                </div>
            </div>

            {/* Metrics Dashboard */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="glass-card p-6 rounded-3xl">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase">Total Revenue</span>
                        <div className="p-2 bg-green-100 dark:bg-green-950/40 text-green-600 rounded-xl">
                            <DollarSign className="w-4 h-4" />
                        </div>
                    </div>
                    <h3 className="text-3xl font-black mt-3">₹{totalEarnings.toLocaleString()}</h3>
                    <p className="mt-2 text-xs font-bold text-green-600 flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5" /> From completed rentals
                    </p>
                </div>

                <div className="glass-card p-6 rounded-3xl">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase">Active Units</span>
                        <div className="p-2 bg-primary-100 dark:bg-primary-950/40 text-primary-600 rounded-xl">
                            <Tractor className="w-4 h-4" />
                        </div>
                    </div>
                    <h3 className="text-3xl font-black mt-3">
                        {activeFleetCount} <span className="text-base text-slate-400 font-medium">/ {equipments.length}</span>
                    </h3>
                    <p className="mt-2 text-xs text-slate-400 font-medium">
                        Units ready for deployment
                    </p>
                </div>

                <div className="glass-card p-6 rounded-3xl">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase">Pending Requests</span>
                        <div className="p-2 bg-amber-100 dark:bg-amber-950/40 text-amber-600 rounded-xl">
                            <Clock className="w-4 h-4" />
                        </div>
                    </div>
                    <h3 className="text-3xl font-black mt-3">{pendingJobsCount}</h3>
                    <p className="mt-2 text-xs text-amber-600 font-bold">
                        Requires provider scheduling
                    </p>
                </div>

                <div className="glass-card p-6 rounded-3xl">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 uppercase">Fleet Rating</span>
                        <div className="p-2 bg-blue-100 dark:bg-blue-950/40 text-blue-600 rounded-xl">
                            <Star className="w-4 h-4 fill-blue-600" />
                        </div>
                    </div>
                    <h3 className="text-3xl font-black mt-3">{avgRating} / 5.0</h3>
                    <p className="mt-2 text-xs text-slate-400 font-medium">
                        Based on verified farmer reviews
                    </p>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div className="flex bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl gap-1">
                    <button
                        onClick={() => setActiveTab('fleet')}
                        className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                            activeTab === 'fleet'
                                ? 'bg-white dark:bg-slate-700 text-primary-600 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                    >
                        <Tractor className="w-4 h-4" />
                        My Equipment Fleet ({equipments.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('bookings')}
                        className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                            activeTab === 'bookings'
                                ? 'bg-white dark:bg-slate-700 text-primary-600 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                    >
                        <Calendar className="w-4 h-4" />
                        Booking & Scheduling ({bookingsList.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('map')}
                        className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
                            activeTab === 'map'
                                ? 'bg-white dark:bg-slate-700 text-primary-600 shadow-sm'
                                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                    >
                        <MapPin className="w-4 h-4" />
                        Operations Map
                    </button>
                </div>
            </div>

            {/* TAB 1: MY EQUIPMENT FLEET */}
            {activeTab === 'fleet' && (
                <div className="space-y-6">
                    {equipments.length === 0 ? (
                        <div className="glass-card p-16 rounded-[40px] text-center flex flex-col items-center justify-center">
                            <div className="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-3xl flex items-center justify-center text-slate-400 mb-4">
                                <Tractor className="w-10 h-10 opacity-50" />
                            </div>
                            <h4 className="text-2xl font-black text-slate-800 dark:text-slate-100">
                                No Equipment Listed Yet
                            </h4>
                            <p className="text-sm text-slate-400 max-w-md mt-2 mb-6">
                                Start sharing your tractors, harvesters, or agricultural machinery with nearby farmers and earn rental income.
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-3">
                                <button onClick={openAddModal} disabled={saving} className="btn-primary flex items-center gap-2 disabled:opacity-50">
                                    <Plus className="w-5 h-5" /> Add Your First Machine
                                </button>
                                <button
                                    type="button"
                                    onClick={handleAddSampleFleet}
                                    disabled={saving}
                                    className="px-5 py-3 rounded-2xl font-bold text-sm bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-all disabled:opacity-50"
                                >
                                    {saving ? 'Adding...' : 'Add sample fleet'}
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {equipments.map((eq) => (
                                <motion.div
                                    key={eq.id}
                                    whileHover={{ y: -4 }}
                                    className="glass-card rounded-[32px] overflow-hidden border border-slate-100 dark:border-slate-800/80 flex flex-col"
                                >
                                    {/* Equipment Image & Badge */}
                                    <div className="relative h-48 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                                        <img
                                            src={eq.img || EQUIPMENT_PLACEHOLDER_IMG}
                                            alt={eq.name}
                                            onError={(e) => {
                                                e.currentTarget.onerror = null;
                                                e.currentTarget.src = EQUIPMENT_PLACEHOLDER_IMG;
                                            }}
                                            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
                                        />
                                        <div className="absolute top-4 left-4">
                                            <span
                                                className={`text-[11px] font-black uppercase tracking-wider px-3 py-1 rounded-full shadow-lg backdrop-blur-md ${
                                                    eq.availability
                                                        ? 'bg-emerald-500/90 text-white'
                                                        : 'bg-rose-500/90 text-white'
                                                }`}
                                            >
                                                {eq.availability ? 'Available' : 'Unavailable'}
                                            </span>
                                        </div>
                                        <div className="absolute top-4 right-4 bg-black/60 backdrop-blur-md text-white text-xs font-bold px-2.5 py-1 rounded-xl flex items-center gap-1">
                                            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                                            {eq.rating || 4.8}
                                        </div>
                                    </div>

                                    {/* Content */}
                                    <div className="p-6 flex-1 flex flex-col">
                                        <div className="flex items-start justify-between gap-2 mb-2">
                                            <div>
                                                <h4 className="font-bold text-lg text-slate-800 dark:text-slate-100 leading-tight">
                                                    {eq.name}
                                                </h4>
                                                <p className="text-xs font-bold text-primary-600 uppercase tracking-wider mt-1">
                                                    {eq.category} • {eq.hp}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-xl font-black text-slate-900 dark:text-white">
                                                    ₹{eq.pricePerHour}
                                                </p>
                                                <p className="text-[10px] text-slate-400 font-semibold uppercase">
                                                    {eq.priceUnit || 'per hour'}
                                                </p>
                                            </div>
                                        </div>

                                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-2 leading-relaxed">
                                            {eq.description}
                                        </p>

                                        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                                            <span className="flex items-center gap-1">
                                                <MapPin className="w-3.5 h-3.5 text-primary-500" /> {eq.location}
                                            </span>
                                            <span className="font-medium text-slate-400">
                                                ID: {eq.id.slice(-6)}
                                            </span>
                                        </div>

                                        {/* Actions */}
                                        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                                            <button
                                                onClick={() => handleToggleAvailability(eq.id, eq.availability)}
                                                disabled={saving}
                                                className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-xs transition-all disabled:opacity-50 ${
                                                    eq.availability
                                                        ? 'bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/20'
                                                        : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-600 dark:bg-emerald-950/20'
                                                }`}
                                            >
                                                {eq.availability ? 'Set Unavailable' : 'Set Available'}
                                            </button>

                                            <button
                                                onClick={() => openEditModal(eq)}
                                                disabled={saving}
                                                title="Edit Equipment"
                                                className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-all disabled:opacity-50"
                                            >
                                                <Edit3 className="w-4 h-4" />
                                            </button>

                                            <button
                                                onClick={() => handleDelete(eq.id, eq.name)}
                                                disabled={saving}
                                                title="Delete Equipment"
                                                className="p-2.5 rounded-xl bg-slate-100 hover:bg-red-50 hover:text-red-600 dark:bg-slate-800 dark:hover:bg-red-950/30 text-slate-400 transition-all disabled:opacity-50"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 2: BOOKING & SCHEDULING */}
            {activeTab === 'bookings' && (
                <div className="space-y-6">
                    {/* Controls Bar */}
                    <div className="glass-card p-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-2 w-full md:w-auto">
                            <div className="relative flex-1 md:w-64">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search by farmer, machine..."
                                    className="pl-9 pr-4 py-2 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs outline-none w-full font-medium"
                                />
                            </div>
                        </div>

                        {/* Status Filter Pills */}
                        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
                            {['ALL', 'PENDING', 'ACCEPTED', 'IN PROGRESS', 'WORK FINISHED', 'COMPLETED', 'REJECTED'].map((status) => (
                                <button
                                    key={status}
                                    onClick={() => setBookingFilter(status)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                                        bookingFilter === status
                                            ? 'bg-primary-600 text-white shadow-md'
                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200'
                                    }`}
                                >
                                    {status === 'ALL' ? 'All' : getBookingStatusLabel(status)}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filteredBookings.length === 0 ? (
                        <div className="glass-card p-16 rounded-[40px] text-center flex flex-col items-center justify-center">
                            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-slate-400 mb-4">
                                <Calendar className="w-8 h-8 opacity-50" />
                            </div>
                            <h4 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                                No Bookings Found
                            </h4>
                            <p className="text-xs text-slate-400 max-w-sm mt-1">
                                {bookingFilter !== 'ALL'
                                    ? `No bookings with status "${getBookingStatusLabel(bookingFilter)}" matching your criteria.`
                                    : "Incoming booking requests from farmers will appear here."}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filteredBookings.map((b) => {
                                const normStatus = normalizeBookingStatus(b.status);
                                return (
                                <div
                                    key={b.id}
                                    className="glass-card p-6 rounded-[28px] flex flex-col lg:flex-row lg:items-center justify-between gap-6 hover:shadow-xl transition-all border border-slate-100 dark:border-slate-800"
                                >
                                    {/* Left: Farmer & Machine Details */}
                                    <div className="flex items-start gap-4">
                                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-400 to-green-600 flex items-center justify-center text-white font-black text-xl shadow-md shadow-primary-500/20 shrink-0">
                                            {b.farmerName ? b.farmerName[0] : 'F'}
                                        </div>

                                        <div>
                                            <div className="flex items-center gap-3">
                                                <h5 className="font-bold text-lg text-slate-900 dark:text-white">
                                                    {b.farmerName}
                                                </h5>
                                                <span
                                                    className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${
                                                        normStatus === 'COMPLETED'
                                                            ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400'
                                                            : normStatus === 'WORK FINISHED'
                                                            ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400'
                                                            : normStatus === 'IN PROGRESS'
                                                            ? 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 animate-pulse'
                                                            : normStatus === 'ACCEPTED'
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                                            : normStatus === 'PENDING'
                                                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400'
                                                            : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                                                    }`}
                                                >
                                                    {getBookingStatusLabel(b.status)}
                                                </span>
                                            </div>

                                            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mt-1 flex items-center gap-1.5">
                                                <Tractor className="w-4 h-4 text-primary-500" />
                                                {b.equipmentName} ({b.hours || 2} Hours)
                                            </p>

                                            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-2">
                                                <span className="flex items-center gap-1">
                                                    <MapPin className="w-3.5 h-3.5" /> {b.location}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <Clock className="w-3.5 h-3.5" />
                                                    {new Date(b.createdAt || b.date).toLocaleDateString()} at{' '}
                                                    {new Date(b.createdAt || b.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <Phone className="w-3.5 h-3.5" /> {b.farmerPhone || 'N/A'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right: Payment & Status Transition Actions */}
                                    <div className="flex flex-wrap items-center justify-between lg:justify-end gap-6 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
                                        <div className="text-left lg:text-right">
                                            <p className="text-2xl font-black text-slate-900 dark:text-white">
                                                ₹{b.amount}
                                            </p>
                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                Payment: {b.paymentStatus || 'Pending'}
                                            </span>
                                        </div>

                                        {/* Action buttons depending on status */}
                                        <div className="flex items-center gap-2">
                                            {normStatus === 'PENDING' && (
                                                <>
                                                    <button
                                                        disabled={saving}
                                                        onClick={() => handleUpdateBookingStatus(b.id, 'ACCEPTED', b)}
                                                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 disabled:opacity-60"
                                                    >
                                                        <CheckCircle2 className="w-4 h-4" /> Accept
                                                    </button>
                                                    <button
                                                        disabled={saving}
                                                        onClick={() => handleUpdateBookingStatus(b.id, 'REJECTED', b)}
                                                        className="px-3 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold transition-all disabled:opacity-60"
                                                    >
                                                        <XCircle className="w-4 h-4" /> Reject
                                                    </button>
                                                </>
                                            )}

                                            {normStatus === 'ACCEPTED' && (
                                                <button
                                                    disabled={saving || !['wallet', 'cash', 'credit'].includes(b.paymentMode)}
                                                    onClick={() => handleUpdateBookingStatus(b.id, 'IN PROGRESS', b)}
                                                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed"
                                                >
                                                    <Play className="w-4 h-4" />
                                                    {['wallet', 'cash', 'credit'].includes(b.paymentMode) ? 'Start Work' : 'Awaiting Payment'}
                                                </button>
                                            )}

                                            {normStatus === 'IN PROGRESS' && (
                                                <button
                                                    disabled={saving}
                                                    onClick={() => handleUpdateBookingStatus(b.id, 'WORK FINISHED', b)}
                                                    className="px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 disabled:opacity-60"
                                                >
                                                    <CheckCircle2 className="w-4 h-4" /> Mark Work Finished
                                                </button>
                                            )}

                                            {normStatus === 'WORK FINISHED' && (
                                                <div className="px-3 py-2 bg-purple-50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400 rounded-xl text-xs font-bold flex items-center gap-1.5">
                                                    <Clock className="w-4 h-4" /> Awaiting Farmer Confirmation
                                                </div>
                                            )}

                                            {normStatus === 'COMPLETED' && (
                                                <div className="px-3 py-2 bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 rounded-xl text-xs font-bold flex items-center gap-1.5">
                                                    <CheckCircle2 className="w-4 h-4" /> Service Finished
                                                </div>
                                            )}

                                            <button
                                                onClick={() => setSelectedBookingDetails(b)}
                                                className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-500 transition-all"
                                                title="View Booking Details"
                                            >
                                                <Settings className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* TAB 3: OPERATIONS MAP */}
            {activeTab === 'map' && (
                <div className="space-y-4">
                    <div className="glass-card p-6 rounded-3xl">
                        <h4 className="text-lg font-bold mb-1">Live Fleet Deployment & Booking Map</h4>
                        <p className="text-xs text-slate-500 mb-4">
                            Interactive geographic view of your agricultural equipment locations and active service assignments.
                        </p>
                        <div className="h-[480px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
                            <GpsMap />
                        </div>
                    </div>
                </div>
            )}

            {/* ADD / EDIT EQUIPMENT MODAL */}
            <AnimatePresence>
                {showAddModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowAddModal(false)}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.95, opacity: 0, y: 20 }}
                            className="relative bg-white dark:bg-slate-900 rounded-[36px] p-8 w-full max-w-xl shadow-2xl max-h-[90vh] overflow-y-auto"
                        >
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 bg-primary-100 dark:bg-primary-950/40 rounded-2xl text-primary-600">
                                        <Tractor className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <h3 className="text-2xl font-black">
                                            {editingEquipment ? 'Edit Equipment' : 'Register New Equipment'}
                                        </h3>
                                        <p className="text-xs text-slate-500">
                                            {editingEquipment ? 'Update rental rate & specifications' : 'List your machinery for farmer rental'}
                                        </p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowAddModal(false)}
                                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"
                                >
                                    <XCircle className="w-5 h-5 text-slate-400" />
                                </button>
                            </div>

                            <form onSubmit={handleSaveEquipment} className="space-y-4">
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-1">
                                        Equipment Name / Model *
                                    </label>
                                    <input
                                        type="text"
                                        value={formName}
                                        onChange={(e) => setFormName(e.target.value)}
                                        placeholder="e.g. Mahindra Yuvo 575 DI"
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 rounded-2xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary-500 border border-transparent"
                                        required
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-bold text-slate-500 uppercase block mb-1">
                                            Category
                                        </label>
                                        <select
                                            value={formCategory}
                                            onChange={(e) => setFormCategory(e.target.value)}
                                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 rounded-2xl text-sm font-semibold outline-none border border-slate-200 dark:border-slate-700"
                                        >
                                            <option value="Tractor">Tractor</option>
                                            <option value="Harvester">Harvester</option>
                                            <option value="Rotavator">Rotavator</option>
                                            <option value="Plough">Plough / Tiller</option>
                                            <option value="Leveller">Laser Leveller</option>
                                            <option value="Sprayer">Sprayer</option>
                                            <option value="Seed Drill">Seed Drill</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="text-xs font-bold text-slate-500 uppercase block mb-1">
                                            Horse Power (HP)
                                        </label>
                                        <input
                                            type="text"
                                            value={formHp}
                                            onChange={(e) => setFormHp(e.target.value)}
                                            placeholder="e.g. 45 HP"
                                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 rounded-2xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary-500 border border-transparent"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-xs font-bold text-slate-500 uppercase block mb-1">
                                            Rental Rate (₹) *
                                        </label>
                                        <input
                                            type="number"
                                            value={formPrice}
                                            onChange={(e) => setFormPrice(e.target.value)}
                                            placeholder="e.g. 800"
                                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 rounded-2xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary-500 border border-transparent"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="text-xs font-bold text-slate-500 uppercase block mb-1">
                                            Rate Unit
                                        </label>
                                        <select
                                            value={formPriceUnit}
                                            onChange={(e) => setFormPriceUnit(e.target.value)}
                                            className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 rounded-2xl text-sm font-semibold outline-none border border-slate-200 dark:border-slate-700"
                                        >
                                            <option value="per hour">per hour</option>
                                            <option value="per acre">per acre</option>
                                            <option value="per day">per day</option>
                                        </select>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-1">
                                        Base Location (Village / Hub)
                                    </label>
                                    <input
                                        type="text"
                                        value={formLocation}
                                        onChange={(e) => setFormLocation(e.target.value)}
                                        placeholder="e.g. Kothrud, Pune"
                                        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 rounded-2xl text-sm font-semibold outline-none focus:ring-2 focus:ring-primary-500 border border-transparent"
                                    />
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-1">
                                        Description
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={formDesc}
                                        onChange={(e) => setFormDesc(e.target.value)}
                                        placeholder="Add implement specifications, fuel policy, etc."
                                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 rounded-2xl text-sm font-normal outline-none focus:ring-2 focus:ring-primary-500 border border-transparent"
                                    />
                                </div>

                                {/* Preset Image Selector */}
                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-2">
                                        Equipment Image
                                    </label>
                                    <div className="grid grid-cols-4 gap-2">
                                        {PRESET_IMAGES.map((imgItem, idx) => (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() => setFormImg(imgItem.url)}
                                                className={`relative h-16 rounded-xl overflow-hidden border-2 transition-all ${
                                                    formImg === imgItem.url
                                                        ? 'border-primary-600 scale-95 shadow-md'
                                                        : 'border-transparent opacity-70 hover:opacity-100'
                                                }`}
                                            >
                                                <img
                                                    src={imgItem.url}
                                                    alt={imgItem.label}
                                                    onError={(e) => {
                                                        e.currentTarget.onerror = null;
                                                        e.currentTarget.src = EQUIPMENT_PLACEHOLDER_IMG;
                                                    }}
                                                    className="w-full h-full object-cover"
                                                />
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Availability Toggle */}
                                <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl">
                                    <div>
                                        <p className="font-bold text-sm">Listing Status</p>
                                        <p className="text-xs text-slate-400">Mark available for immediate booking</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setFormAvailable(!formAvailable)}
                                        className={`w-12 h-7 rounded-full p-1 transition-colors ${
                                            formAvailable ? 'bg-primary-600' : 'bg-slate-300 dark:bg-slate-700'
                                        }`}
                                    >
                                        <div
                                            className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform ${
                                                formAvailable ? 'translate-x-5' : 'translate-x-0'
                                            }`}
                                        />
                                    </button>
                                </div>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="btn-primary w-full py-4 text-base font-bold shadow-lg shadow-primary-600/30 mt-4 disabled:opacity-60"
                                >
                                    {saving ? 'Saving...' : (editingEquipment ? 'Save Changes' : 'Publish Equipment Listing')}
                                </button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* BOOKING DETAILS MODAL */}
            <AnimatePresence>
                {liveSelectedBooking && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={closeBookingDetails}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.95, opacity: 0 }}
                            className="relative bg-white dark:bg-slate-900 rounded-[36px] p-8 w-full max-w-lg shadow-2xl space-y-6"
                        >
                            <div className="flex items-center justify-between">
                                <h3 className="text-xl font-black">Booking Details</h3>
                                <button
                                    onClick={closeBookingDetails}
                                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"
                                >
                                    <XCircle className="w-5 h-5 text-slate-400" />
                                </button>
                            </div>

                            <div className="space-y-4 text-sm">
                                <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl space-y-2">
                                    <div className="flex justify-between">
                                        <span className="text-slate-400 font-bold">Booking ID:</span>
                                        <span className="font-mono font-bold">{liveSelectedBooking.id}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-400 font-bold">Farmer Name:</span>
                                        <span className="font-bold">{liveSelectedBooking.farmerName}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-400 font-bold">Contact Phone:</span>
                                        <span className="font-bold">{liveSelectedBooking.farmerPhone || 'N/A'}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-400 font-bold">Location:</span>
                                        <span className="font-bold">{liveSelectedBooking.location}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-400 font-bold">Equipment:</span>
                                        <span className="font-bold">{liveSelectedBooking.equipmentName}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-400 font-bold">Status:</span>
                                        <span className="font-bold uppercase text-primary-600">{getBookingStatusLabel(liveSelectedBooking.status)}</span>
                                    </div>
                                    <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700">
                                        <span className="font-bold">Total Amount:</span>
                                        <span className="text-lg font-black text-green-600">₹{liveSelectedBooking.amount}</span>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-2">
                                        Update Booking Status:
                                    </label>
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
                                                    disabled={saving || (st === 'IN PROGRESS' && !hasPaymentMode)}
                                                    onClick={() => handleUpdateBookingStatus(liveSelectedBooking.id, st, liveSelectedBooking)}
                                                    className="py-2.5 px-3 rounded-xl font-bold text-xs transition-all border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-not-allowed"
                                                >
                                                    {st === 'IN PROGRESS' && !hasPaymentMode ? 'Awaiting Payment Choice' : `Mark ${getBookingStatusLabel(st)}`}
                                                </button>
                                            ));
                                        })()}
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default ProviderHub;

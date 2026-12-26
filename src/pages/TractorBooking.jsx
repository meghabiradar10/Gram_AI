import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Tractor, MapPin, Star, CheckCircle2, X, Navigation,
    Settings, ShieldCheck, ArrowRight, Phone,
    FileText, Download, User, Sprout, Truck, Scissors, AlertTriangle,
    MessageSquare, Loader2, Zap, Timer, Signal, Users, ChevronRight,
    PhoneOff, ThumbsUp, ThumbsDown, Wallet as WalletIcon
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useWallet } from '../context/WalletContext';
import { useAuth } from '../context/AuthContext';
import {
    createBooking,
    subscribeBooking,
    updateBookingPayment,
    completeBooking
} from '../services/bookingService';
import {
    subscribeAvailableEquipments,
    mapEquipmentCategoryToGroup,
    EQUIPMENT_PLACEHOLDER_IMG
} from '../services/equipmentService';
import GpsMap from '../components/common/GpsMap';
import LocationSearch from '../components/common/LocationSearch';
import { toast } from 'react-toastify';

/* ─── Static Demo Data ─────────────────────────────────── */
const DRIVER = {
    name: { en: 'Raju Patil', mr: 'राजू पाटील' },
    vehicle: { en: 'Mahindra 575 DI', mr: 'महिंद्रा ५७५ DI' },
    experience: { en: '8 years', mr: '८ वर्षे' },
    rating: 4.8, reviews: 214, phone: '9876543210',
    distance: { en: '2.3 km (Demo)', mr: '२.३ किमी (डेमो)' },
    id: 'MH-12-RJ-0471', avatar: 'RP'
};

const CATEGORIES = [
    { id: 'prep', label: { en: 'Land Prep', mr: 'जमीन तयारी' }, Icon: Tractor, color: 'green' },
    { id: 'sowing', label: { en: 'Sowing', mr: 'पेरणी' }, Icon: Sprout, color: 'emerald' },
    { id: 'harvest', label: { en: 'Harvest', mr: 'कापणी' }, Icon: Scissors, color: 'amber' }
];

const t_ui = {
    en: {
        rentTractor: 'Rent a Tractor', nearbyProviders: 'Nearby providers available', findMachinery: 'Find Machinery',
        useGPS: 'Use Current GPS', villagePlaceholder: 'Enter village name', plotPlaceholder: 'Plot number / Landmark',
        groupBooking: 'Small Land Group Booking (-20%)', groupHelp: 'Book with neighbors to save fuel costs',
        selectService: 'Select Service', chooseNearby: 'Choose nearby machinery', paymentMethod: 'Payment Method',
        walletPay: 'Pay from Wallet', cashUPI: 'Cash / UPI', kisanCredit: 'Kisan Credit / Pay Later', payLaterDesc: 'Pay after harvest (0% interest)',
        total: 'Total', finding: 'Finding Nearest Providers...', matching: 'Connecting with closest operator',
        arriving: 'Tractor is Arriving!', eta: 'ETA', dist: 'Distance', complete: 'Service Completed!',
        download: 'Download Receipt', bookNew: 'Book New Service', report: 'Report Issue',
        joining: 'Joining nearest tractor group...', groupActive: 'Group Active: 4 Neighbors Online',
        serviceStarted: 'Service Started', workProgress: 'Field Work Progress (Demo)', minsLeft: 'min left (Demo)',
        loc_fixed: '📍 GPS Tracking Active', callFeedbackTitle: 'Call Feedback', didPickUp: 'Did the provider pick up?',
        isComing: 'Is Raju Bhai coming?', driverStatus: 'Driver Status', coming: 'Yes, Coming',
        notPicking: 'Not Picking Up', busy: 'Busy / Out of reach', lateReply: 'Asked to wait longer',
        submit: 'Submit Feedback',
        waitingStart: 'Waiting for provider to start work',
        waitingWorkFinish: 'Waiting for provider to mark work finished',
        workFinishedTitle: 'Work Finished — Confirm Completion',
        finishWorkPrompt: 'Tap Finish & Confirm to complete booking and settle payment',
        finishWorkBtn: 'Finish & Confirm Work',
        landSize: 'Land Size',
        acre: 'Acre',
        guntha: 'Guntha',
        estTime: 'Est. Time',
        estCost: 'Est. Cost',
        finalBill: 'Final Bill Summary',
        rate: 'Rate',
        timeSpent: 'Time Spent',
        rateService: 'How was the service?',
        bookingRequestSent: 'Booking Request Sent',
        waitingAcceptance: 'Waiting for provider acceptance',
        requestAccepted: 'Your booking request has been accepted by the provider.',
        requestRejected: 'Your booking request has been rejected by the provider.',
        proceedToPayment: 'Proceed to Payment Method',
        selectAnotherProvider: 'Select Another Provider / Machinery',
        simulateAccept: 'Simulate Provider Accept',
        simulateReject: 'Simulate Provider Reject',
        scheduled: 'Scheduled',
        provider: 'Provider',
        service: 'Service'
    },
    mr: {
        rentTractor: 'ट्रॅक्टर भाड्याने घ्या', nearbyProviders: 'जवळपासचे सुविधा पुरवठादार उपलब्ध', findMachinery: 'मशिनरी शोधा',
        useGPS: 'चालू जीपीएस वापरा', villagePlaceholder: 'गावाचे नाव टाका', plotPlaceholder: 'प्लॉट नंबर / लँडमार्क',
        groupBooking: 'लहान जमीन गट बुकिंग (-२०%)', groupHelp: 'इंधन खर्च वाचवण्यासाठी शेजाऱ्यांसोबत बुक करा',
        selectService: 'सेवा निवडा', chooseNearby: 'जवळपासची मशिनरी निवडा', paymentMethod: 'पेमेंट पद्धत',
        walletPay: 'वॉलेटमधून भरा', cashUPI: 'कॅश / UPI', kisanCredit: 'किसान क्रेडिट / नंतर पैसे द्या', payLaterDesc: 'कापणीनंतर पैसे द्या (०% व्याज)',
        total: 'एकूण', finding: 'जवळपासचे पुरवठादार शोधत आहे...', matching: 'जवळच्या ऑपरेटरशी जोडत आहे',
        arriving: 'ट्रॅक्टर येत आहे!', eta: 'वेळ', dist: 'अंतर', complete: 'सेवा पूर्ण झाली!',
        download: 'पावती डाउनलोड करा', bookNew: 'नवीन सेवा बुक करा', report: 'तक्रार नोंदवा',
        joining: 'जवळच्या ट्रॅक्टर गटात सामील होत आहे...', groupActive: 'गट सक्रिय: ४ शेजारी ऑनलाइन',
        serviceStarted: 'सेवा सुरू झाली', workProgress: 'कामाची प्रगती (डेमो)', minsLeft: 'मिनिटे शिल्लक (डेमो)',
        loc_fixed: '📍 जीपीएस ट्रॅकिंग सक्रिय', callFeedbackTitle: 'कॉल फीडबॅक', didPickUp: 'पुरवठादाराने कॉल उचलला का?',
        isComing: 'राजू पाटील येत आहेत का?', driverStatus: 'ड्रायव्हरची स्थिती', coming: 'हो, येत आहेत',
        notPicking: 'उचलत नाही', busy: 'व्यस्त / पोहोचबाहेर', lateReply: 'काही वेळ थांबण्यास सांगितले',
        submit: 'फीडबॅक द्या',
        waitingStart: 'पुरवठादाराने काम सुरू करण्याची प्रतीक्षा आहे',
        waitingWorkFinish: 'पुरवठादाराने काम पूर्ण झाल्याचे नोंदवण्याची प्रतीक्षा आहे',
        workFinishedTitle: 'काम पूर्ण झाले — खात्री करा',
        finishWorkPrompt: 'बुकिंग पूर्ण करण्यासाठी आणि पेमेंटसाठी खालील बटण दाबा',
        finishWorkBtn: 'काम पूर्ण करा आणि खात्री करा',
        landSize: 'जमीन क्षेत्र',
        acre: 'एकर',
        guntha: 'गुंठा',
        estTime: 'अंदाजे वेळ',
        estCost: 'अंदाजे खर्च',
        finalBill: 'अंतिम बिल तपशील',
        rate: 'दर',
        timeSpent: 'लागलेला वेळ',
        rateService: 'सेवा कशी होती?',
        bookingRequestSent: 'बुकिंग विनंती पाठवली',
        waitingAcceptance: 'पुरवठादाराच्या मंजुरीची प्रतीक्षा',
        requestAccepted: 'तुमची बुकिंग विनंती पुरवठादाराने स्वीकारली आहे.',
        requestRejected: 'तुमची बुकिंग विनंती पुरवठादाराने नाकारली आहे.',
        proceedToPayment: 'पेमेंट पद्धतीकडे जा',
        selectAnotherProvider: 'दुसरा पुरवठादार / मशिनरी निवडा',
        simulateAccept: 'पुरवठादार मंजुरी सिम्युलेट करा',
        simulateReject: 'पुरवठादार नकार सिम्युलेट करा',
        scheduled: 'नियोजित',
        provider: 'पुरवठादार',
        service: 'सेवा'
    }
};

const StarRow = ({ rating, size = 3 }) => (
    <span className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map(s => (
            <Star key={s} className={`w-${size} h-${size} ${s <= Math.round(rating) ? 'text-amber-400 fill-amber-400' : 'text-slate-200 dark:text-slate-700'}`} />
        ))}
    </span>
);

const Badge = ({ text, bc = 'green' }) => {
    const map = {
        green: 'bg-green-100 text-green-700', blue: 'bg-blue-100 text-blue-700',
        orange: 'bg-orange-100 text-orange-700', purple: 'bg-purple-100 text-purple-700'
    };
    return <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${map[bc] || map.green}`}>{text}</span>;
};

const SlidePanel = ({ children, z = 'z-20' }) => (
    <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 280 }}
        className={`absolute bottom-0 left-0 right-0 md:left-auto md:right-4 md:bottom-4 md:w-[420px] md:rounded-[2.5rem] ${z} bg-white dark:bg-slate-900 rounded-t-[2rem] p-5 shadow-2xl border-t border-slate-100 dark:border-slate-800`}>
        <div className="w-10 h-1 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto mb-4" />
        {children}
    </motion.div>
);

const TractorBooking = () => {
    const { lang } = useLanguage();
    const l = t_ui[lang] || t_ui['en'];
    const [stage, setStage] = useState('search');
    const [village, setVillage] = useState('');
    const [plotNo, setPlotNo] = useState('');
    const [location, setLocation] = useState('');
    const [landSize, setLandSize] = useState('1');
    const [landUnit, setLandUnit] = useState('acre');
    const [isGroup, setIsGroup] = useState(false);
    const [selectedCat, setSelectedCat] = useState(null);
    const [selectedMachine, setSelectedMachine] = useState(null);
    const [paymentMode, setPaymentMode] = useState('wallet');
    const [workProgress, setWorkProgress] = useState(0);
    const [userRating, setUserRating] = useState(0);
    const [locating, setLocating] = useState(false);
    const [showCallFeedback, setShowCallFeedback] = useState(false);
    const [callOutcome, setCallOutcome] = useState(null);
    const [mapCenter, setMapCenter] = useState(null); // External center for GpsMap
    const progressRef = useRef(null);

    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const rawBookingParam = (searchParams.get('bookingId') || '').trim();
    const deepLinkBookingId = rawBookingParam.length > 0 && rawBookingParam.length <= 128 && !/[/?#]/.test(rawBookingParam)
        ? rawBookingParam
        : '';
    const invalidBookingParam = rawBookingParam.length > 0 && !deepLinkBookingId;
    const [activeBookingId, setActiveBookingId] = useState(null);
    const [activeBooking, setActiveBooking] = useState(null);
    const [bookingStatus, setBookingStatus] = useState('PENDING');
    const [saving, setSaving] = useState(false);
    const bookingStatusRef = useRef('PENDING');
    const hydratedBookingIdRef = useRef(null);
    const availableMachinesRef = useRef([]);
    const selectedCatRef = useRef(null);
    const [availableMachines, setAvailableMachines] = useState([]);
    const [machinesLoading, setMachinesLoading] = useState(true);

    const effectiveBookingId = deepLinkBookingId || activeBookingId || null;

    const clearBookingParam = useCallback(() => {
        if (!searchParams.has('bookingId')) return;
        const next = new URLSearchParams(searchParams);
        next.delete('bookingId');
        setSearchParams(next, { replace: true });
    }, [searchParams, setSearchParams]);

    useEffect(() => {
        const unsubscribe = subscribeAvailableEquipments(
            (items) => {
                const mapped = items.map((doc) => ({
                    id: doc.id,
                    name: doc.name,
                    category: doc.category,
                    bookingGroup: mapEquipmentCategoryToGroup(doc.category),
                    price: Number(doc.pricePerHour || 0),
                    priceUnit: doc.priceUnit || 'per hour',
                    eta: { en: '20 min (Demo)', mr: '२० मिनिटे (डेमो)' },
                    hp: doc.hp || '45 HP',
                    rating: doc.rating ?? 4.8,
                    reviews: doc.reviewsCount ?? 0,
                    badge: { en: doc.category || 'Equipment', mr: doc.category || 'साधन' },
                    bc: 'green',
                    desc: doc.description || doc.location || '',
                    img: doc.img || '',
                    location: doc.location || '',
                    providerId: doc.ownerId,
                    providerName: doc.ownerName || 'Provider',
                    providerPhone: doc.ownerPhone || ''
                }));
                setAvailableMachines(mapped);
                setMachinesLoading(false);
            },
            (err) => {
                toast.error(err?.message || 'Failed to load available machinery');
                setMachinesLoading(false);
            }
        );
        return unsubscribe;
    }, []);

    const categoryMachines = useMemo(() => {
        if (!selectedCat) return [];
        return availableMachines.filter((m) => m.bookingGroup === selectedCat.id);
    }, [availableMachines, selectedCat]);

    const handleDownloadReceipt = async () => {
        const { jsPDF } = await import('jspdf');
        const doc = new jsPDF();
        
        // Colors
        const primaryColor = [22, 163, 74]; // GramAI Green
        const secondaryColor = [30, 41, 59]; // Slate 800

        // Branding
        doc.setFillColor(...primaryColor);
        doc.rect(0, 0, 210, 40, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(24);
        doc.setFont('helvetica', 'bold');
        doc.text('GramAI Tractor Service', 20, 25);
        doc.setFontSize(10);
        doc.text('MECHANIZED FARMING SERVICE RECEIPT', 20, 32);

        // Receipt ID & Date
        doc.setTextColor(...secondaryColor);
        doc.setFontSize(14);
        doc.text('SERVICE COMPLETION RECEIPT', 20, 55);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Booking ID: ${activeBookingId || ('TRC-' + (Math.floor(Math.random() * 90000) + 10000))}`, 20, 62);
        doc.text(`Date: ${new Date().toLocaleDateString()}`, 20, 67);
        doc.text(`Farmer: ${village} (Plot: ${plotNo})`, 20, 72);

        // Horizontal Line
        doc.setDrawColor(203, 213, 225);
        doc.line(20, 80, 190, 80);

        // Service Details
        doc.setFont('helvetica', 'bold');
        doc.text('SERVICE SPECIFICATIONS', 20, 90);
        doc.setFont('helvetica', 'normal');
        doc.text(`Equipment: ${(selectedMachine?.name && getVal(selectedMachine.name)) || 'Mahindra Arjun 605 DI'}`, 25, 100);
        doc.text(`Provider: ${selectedMachine?.providerName || 'Provider'}`, 25, 107);
        doc.text(`Location: Area of ${village || 'Kothrud'}`, 25, 114);
        doc.text(`Status: Service Successfully Completed`, 25, 121);

        // Work Log
        doc.setFont('helvetica', 'bold');
        doc.text('WORK LOG', 20, 130);
        doc.setFont('helvetica', 'normal');
        doc.text(`Time Started: ${new Date(Date.now() - 3600000).toLocaleTimeString()}`, 25, 140);
        doc.text(`Time Finished: ${new Date().toLocaleTimeString()}`, 25, 147);
        doc.text(`Duration: ${finalHours} Hours`, 25, 154);

        // Billing Table
        doc.setFillColor(248, 250, 252);
        doc.rect(20, 170, 170, 40, 'F');
        doc.setFont('helvetica', 'bold');
        doc.text('BILLING SUMMARY', 20, 165);
        
        doc.text('Description', 25, 180);
        doc.text('Hourly Rate', 110, 180);
        doc.text('Amount', 160, 180);
        
        doc.setFont('helvetica', 'normal');
        doc.line(20, 183, 190, 183);
        doc.text(`Tractor Rental (${finalHours} hrs)`, 25, 192);
        doc.text(`₹${hourlyRate}/hr`, 110, 192);
        doc.text(`₹${finalTotal}`, 160, 192);

        // Total
        doc.setFillColor(...primaryColor);
        doc.rect(140, 220, 50, 15, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.text(`TOTAL: ₹${finalTotal}`, 145, 230);

        // Footer
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(8);
        doc.text('This receipt is a valid proof of service for Maharashtra Agriculture Subsidy claims.', 105, 275, { align: 'center' });
        doc.text('GramAI Mechanization Program.', 105, 280, { align: 'center' });
        doc.text('Support: 1800-GRM-PRO-AGRI', 105, 285, { align: 'center' });

        doc.save(`GramAI_TractorReceipt_${plotNo || 'Village'}.pdf`);
        toast.success("Tractor Receipt Downloaded!");
    };

    const { balance, payForRental } = useWallet();

    const handleFinishWork = async () => {
        if (saving || !activeBookingId) return;
        if (bookingStatusRef.current !== 'WORK FINISHED') {
            toast.info(l.waitingWorkFinish);
            return;
        }
        const storedMode = activeBooking?.paymentMode;
        if (!['wallet', 'cash', 'credit'].includes(storedMode)) {
            toast.error('Booking payment mode is missing. Please refresh and try again.');
            return;
        }
        const machineTitle = (selectedMachine?.name && getVal(selectedMachine.name)) || activeBooking?.equipmentName || 'Tractor';
        const targetProviderId = activeBooking?.providerId || selectedMachine?.providerId;

        setSaving(true);
        try {
            if (storedMode === 'wallet') {
                // Atomic transaction: debit farmer, credit provider, write rental_<bookingId> txs, complete booking
                const paid = await payForRental({
                    farmerId: user?.id,
                    providerId: targetProviderId,
                    bookingId: activeBookingId,
                    title: `Tractor Rental: ${machineTitle}`
                });
                if (!paid) return;
            } else {
                await completeBooking(activeBookingId);
            }

            setStage('completed');
        } catch (err) {
            toast.error(err?.message || 'Failed to complete booking');
        } finally {
            setSaving(false);
        }
    };

    const getVal = (v) => {
        if (v === null || v === undefined) return '';
        if (typeof v === 'string' || typeof v === 'number') return String(v);
        return v[lang] || v.en || '';
    };

    const handleLocationSelect = (item) => {
        setVillage(item.name.split(',')[0]);
        setLocation(item.name);
        setMapCenter({ lat: item.lat, lng: item.lng, name: item.name });
    };

    const handleMapLocationChange = useCallback((loc) => {
        // Sync UI only when user interacts directly with the map or auto-locate completes
        setVillage(loc.name?.split(',')[0] || '');
        setLocation(loc.name || '');
    }, []);

    useEffect(() => {
        bookingStatusRef.current = bookingStatus;
    }, [bookingStatus]);

    useEffect(() => {
        availableMachinesRef.current = availableMachines;
    }, [availableMachines]);

    useEffect(() => {
        selectedCatRef.current = selectedCat;
    }, [selectedCat]);

    useEffect(() => {
        if (!invalidBookingParam) return;
        toast.error('Invalid booking link.');
        clearBookingParam();
    }, [invalidBookingParam, clearBookingParam]);

    // Real-time Firestore listener for the farmer's active or deep-linked booking
    useEffect(() => {
        if (!effectiveBookingId) return;

        const unsubscribe = subscribeBooking(
            effectiveBookingId,
            (curr) => {
                const isDeepLinkHydration = Boolean(deepLinkBookingId) &&
                    effectiveBookingId === deepLinkBookingId &&
                    hydratedBookingIdRef.current !== effectiveBookingId;

                if (!curr) {
                    if (isDeepLinkHydration) {
                        toast.error('Booking not found or no longer available.');
                        clearBookingParam();
                    }
                    return;
                }

                if (user?.id && curr.farmerId !== user.id) {
                    toast.error('You do not have access to this booking.');
                    if (isDeepLinkHydration) {
                        clearBookingParam();
                    }
                    return;
                }

                setActiveBooking(curr);
                if (['wallet', 'cash', 'credit'].includes(curr.paymentMode)) {
                    setPaymentMode(curr.paymentMode);
                }

                if (isDeepLinkHydration) {
                    hydratedBookingIdRef.current = curr.id;
                    setActiveBookingId(curr.id);
                    const locText = curr.location || '';
                    setLocation(locText);
                    setVillage(locText ? locText.split(',')[0].trim() : '');
                    setPlotNo(curr.plotNo || '');
                    const matched = availableMachinesRef.current.find((m) => m.id === curr.equipmentId);
                    const fallbackRate = curr.hours > 0 ? Math.round(Number(curr.amount || 0) / Number(curr.hours)) : Number(curr.amount || 0);
                    setSelectedMachine(matched || {
                        id: curr.equipmentId,
                        name: curr.equipmentName || 'Tractor',
                        category: curr.category || 'Tractor',
                        price: fallbackRate,
                        eta: { en: '20 min (Demo)', mr: '२० मिनिटे (डेमो)' },
                        hp: '45 HP',
                        providerId: curr.providerId,
                        providerName: curr.providerName || 'Provider',
                        providerPhone: ''
                    });
                    const normHydrated = curr.status || 'PENDING';
                    bookingStatusRef.current = normHydrated;
                    setBookingStatus(normHydrated);
                    if (normHydrated === 'IN PROGRESS' || normHydrated === 'WORK FINISHED') {
                        setStage('inprogress');
                    } else if (normHydrated === 'COMPLETED') {
                        setStage('completed');
                    } else if (normHydrated === 'ACCEPTED') {
                        setStage(['wallet', 'cash', 'credit'].includes(curr.paymentMode) ? 'arriving' : 'payment');
                    } else {
                        setStage('waiting_acceptance');
                    }
                    return;
                }

                if (!curr.status) return;
                const norm = curr.status;
                if (norm === 'IN PROGRESS' || norm === 'WORK FINISHED') {
                    setStage('inprogress');
                } else if (norm === 'COMPLETED') {
                    setStage('completed');
                } else if (norm === 'REJECTED') {
                    toast.error(l.requestRejected);
                    bookingStatusRef.current = 'PENDING';
                    setBookingStatus('PENDING');
                    setActiveBooking(null);
                    setActiveBookingId(null);
                    hydratedBookingIdRef.current = null;
                    clearBookingParam();
                    setStage(selectedCatRef.current ? 'select' : 'search');
                    return;
                }
                if (norm !== bookingStatusRef.current) {
                    bookingStatusRef.current = norm;
                    setBookingStatus(norm);
                    if (norm === 'ACCEPTED') {
                        toast.success(l.requestAccepted);
                    } else if (norm === 'WORK FINISHED') {
                        toast.info(l.workFinishedTitle);
                    }
                }
            },
            (err) => {
                const isPermission = err?.code === 'permission-denied';
                toast.error(
                    isPermission
                        ? 'Unable to open this booking. It may belong to another account.'
                        : (err?.message || 'Failed to sync booking status')
                );
                if (deepLinkBookingId && effectiveBookingId === deepLinkBookingId) {
                    clearBookingParam();
                }
            }
        );

        return unsubscribe;
    }, [effectiveBookingId, deepLinkBookingId, user?.id, clearBookingParam, l.requestAccepted, l.requestRejected, l.workFinishedTitle]);

    useEffect(() => {
        if (stage === 'inprogress') {
            setWorkProgress(0);
            progressRef.current = setInterval(() => {
                setWorkProgress(p => { if (p >= 100) { clearInterval(progressRef.current); return 100; } return p + 1; });
            }, 180);
            return () => clearInterval(progressRef.current);
        }
    }, [stage]);

    const handleSearch = (e) => { e.preventDefault(); if (!village.trim()) { toast.warn(l.villagePlaceholder); return; } setLocation(village); setStage('category'); };

    const handleGPS = () => {
        setLocating(true);
        toast.info(lang === 'mr' ? '📍 अचूक रिअल-टाइम लोकेशन शोधत आहे...' : '📍 Fetching precise real-time location...');

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    try {
                        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
                        if (!res.ok) {
                            throw new Error(`Reverse geocoding failed: ${res.status}`);
                        }
                        const data = await res.json();
                        const addr = data.address;
                        const placeName = addr.village || addr.suburb || addr.town || addr.city || 'My Farm';
                        const distName = addr.state_district || addr.county || 'Pune';
                        const fullLoc = `${placeName}, ${distName}`;
                        setVillage(placeName); setLocation(fullLoc); setMapCenter({ lat: latitude, lng: longitude, name: fullLoc }); setLocating(false); setStage('category');
                        toast.success(`${l.loc_fixed}: ${fullLoc}`);
                    } catch (err) {
                        console.error("Reverse geocoding error:", err);
                        setVillage('Kothrud'); setLocation('Kothrud, Pune'); setMapCenter({ lat: 18.5074, lng: 73.8077, name: 'Kothrud, Pune' }); setLocating(false); setStage('category');
                        toast.warn('Location lookup failed. Using demo location: Kothrud, Pune');
                    }
                },
                () => {
                    setLocating(false); setVillage('Kothrud'); setLocation('Kothrud, Pune'); setMapCenter({ lat: 18.5074, lng: 73.8077, name: 'Kothrud, Pune' }); setStage('category');
                    toast.error(lang === 'mr' ? 'GPS सापडले नाही, कृपया नोंद करा' : 'GPS error. Using Demo Location: Kothrud');
                }
            );
        } else {
            setLocating(false); toast.error('GPS not supported');
        }
    };

    const handleCall = () => {
        const callerName = selectedMachine?.providerName || getVal(DRIVER.name);
        toast.info(`Calling ${callerName}...`);
        setTimeout(() => setShowCallFeedback(true), 2500);
    };

    const submitFeedback = () => {
        if (!callOutcome) return;
        toast.success(lang === 'mr' ? 'अभिप्राय नोंदवला गेला' : 'Feedback recorded. Admin notified.');
        setShowCallFeedback(false);
    };

    const handleCatSelect = (cat) => { setSelectedCat(cat); setStage('select'); };

    // 1. Farmer sends booking request to that particular provider
    const handleBook = async (machine) => {
        if (saving) return;
        const unitLabel = machine?.priceUnit || 'per hour';
        if (String(unitLabel).trim().toLowerCase() !== 'per hour') {
            toast.error(`Only per-hour equipment can be booked right now (${unitLabel}).`);
            return;
        }
        const machineTitle = (machine?.name && getVal(machine.name)) || 'Tractor';
        const catLabel = selectedCat ? getVal(selectedCat.label) : 'Land Prep';
        const basePrice = Math.round(Number(machine.price || 0));
        const machineHourlyRate = isGroup ? Math.round(basePrice * 0.8) : basePrice;
        const bookingHours = Number.isFinite(estHours) && estHours > 0
            ? (parseFloat(estHours.toFixed(1)) || 0.1)
            : 2;
        const bookingAmount = Math.max(1, Math.round(machineHourlyRate * bookingHours));

        setSaving(true);
        try {
            const created = await createBooking(user, machine, {
                equipmentName: machineTitle,
                category: catLabel,
                amount: bookingAmount,
                hours: bookingHours,
                location: location || village || 'Kothrud, Pune',
                plotNo: plotNo || 'Plot #1',
                notes: `Requested ${machineTitle} for ${catLabel} in ${village || 'Field'}`
            });

            setSelectedMachine(machine);
            setActiveBooking(created);
            setActiveBookingId(created.id);
            bookingStatusRef.current = 'PENDING';
            setBookingStatus('PENDING');
            toast.info(`${l.bookingRequestSent}: ${created.providerName}`);
            // 2. Farmer sees waiting notification (Do not show payment method immediately)
            setStage('waiting_acceptance');
        } catch (err) {
            toast.error(err?.message || 'Failed to send booking request');
        } finally {
            setSaving(false);
        }
    };

    // 6. Payment method confirmation (appears only after provider acceptance)
    const handlePay = async (mode) => {
        if (saving || !activeBookingId) return;
        const payStatusDesc = mode === 'wallet'
            ? 'Pay via Wallet'
            : mode === 'cash'
            ? 'Pay on Delivery'
            : 'Credit / Pay Later';

        setSaving(true);
        try {
            await updateBookingPayment(activeBookingId, {
                paymentMode: mode,
                paymentStatus: payStatusDesc
            });
            setPaymentMode(mode);
            toast.success(lang === 'mr' ? 'पेमेंट पद्धत निवडली!' : 'Payment method confirmed!');
            // 7. Tractor Arrival or Scheduling
            setStage('arriving');
        } catch (err) {
            toast.error(err?.message || 'Failed to save payment method');
        } finally {
            setSaving(false);
        }
    };

    const resetAll = () => { 
        setStage('search'); 
        setVillage(''); 
        setPlotNo(''); 
        setLocation(''); 
        setLandSize('1'); 
        setSelectedCat(null); 
        setSelectedMachine(null); 
        setWorkProgress(0); 
        setUserRating(0); 
        setIsGroup(false);
        setPaymentMode('wallet');
        setShowCallFeedback(false);
        setCallOutcome(null);
        setActiveBooking(null);
        setActiveBookingId(null);
        setBookingStatus('PENDING');
        hydratedBookingIdRef.current = null;
        clearBookingParam();
    };

    const baseSelectedPrice = selectedMachine ? Math.round(Number(selectedMachine.price || 0)) : 0;
    const hourlyRate = selectedMachine ? (isGroup ? Math.round(baseSelectedPrice * 0.8) : baseSelectedPrice) : 0;
    const estHours = parseFloat(landSize) * (landUnit === 'acre' ? 1.5 : 0.04); // Rough estimate: 1.5hr per acre
    const safeEstHours = Number.isFinite(estHours) && estHours > 0 ? (parseFloat(estHours.toFixed(1)) || 0.1) : 2;
    const estTotal = Math.max(hourlyRate > 0 ? 1 : 0, Math.round(hourlyRate * safeEstHours));

    const finalHours = activeBooking?.hours ?? safeEstHours;
    const finalTotal = activeBooking?.amount ?? estTotal;

    return (
        <div className="relative h-[calc(100vh-100px)] w-full overflow-hidden flex flex-col font-sans">
            <div className="absolute inset-0 z-0">
                <GpsMap 
                    activeTrack={['arriving', 'inprogress'].includes(stage) ? { pos: 50, owner: getVal(DRIVER.name) } : null}
                    className="h-full w-full rounded-none border-none shadow-none z-0" 
                    externalCenter={mapCenter}
                    onLocationChange={handleMapLocationChange}
                />
            </div>

            <AnimatePresence>
                {stage === 'search' && (
                    <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -40, opacity: 0 }}
                        className="absolute bottom-0 left-0 right-0 z-20 p-4 bg-gradient-to-t from-black/20 to-transparent flex justify-center">
                        <div className="w-full max-w-md bg-white dark:bg-slate-900 p-5 rounded-[2.5rem] shadow-2xl border border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 bg-green-500 rounded-2xl flex items-center justify-center shadow-lg"><Tractor className="w-5 h-5 text-white" /></div>
                                <div><h2 className="text-lg font-black">{l.rentTractor}</h2><p className="text-[10px] text-slate-500 font-bold">{l.nearbyProviders}</p></div>
                                <div className="ml-auto flex items-center gap-1 bg-green-100 dark:bg-green-900/30 px-3 py-1 rounded-full"><Signal className="w-3 h-3 text-green-600 animate-pulse" /><span className="text-[9px] font-black text-green-700 dark:text-green-400">Stable</span></div>
                            </div>

                            <form onSubmit={handleSearch} className="space-y-3">
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="col-span-2">
                                        <LocationSearch 
                                            placeholder={l.villagePlaceholder}
                                            initialValue={village}
                                            onSelect={handleLocationSelect}
                                        />
                                    </div>
                                    <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-3 flex items-center gap-3 border border-transparent focus-within:border-green-400">
                                        <FileText className="w-4 h-4 text-slate-400 shrink-0" /><input value={plotNo} onChange={e => setPlotNo(e.target.value)} placeholder={l.plotPlaceholder} className="bg-transparent outline-none flex-1 font-bold text-xs" />
                                    </div>
                                    <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-3 flex items-center gap-2 border border-transparent focus-within:border-green-400">
                                        <p className="text-[10px] font-black text-slate-400 shrink-0">{l.landSize}</p>
                                        <input type="number" step="0.5" value={landSize} onChange={e => setLandSize(e.target.value)} className="bg-transparent outline-none flex-1 font-bold text-xs w-full" />
                                    </div>
                                    <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-1 flex items-center gap-1">
                                        {['acre', 'guntha'].map(u => (
                                            <button key={u} type="button" onClick={() => setLandUnit(u)}
                                                className={`flex-1 py-2 rounded-xl text-[9px] font-black transition-all ${landUnit === u ? 'bg-white dark:bg-slate-700 shadow-sm text-green-600' : 'text-slate-400'}`}>
                                                {l[u]}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <button type="button" onClick={() => setIsGroup(!isGroup)}
                                    className={`w-full flex items-center gap-3 p-3 rounded-2xl border transition-all ${isGroup ? 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800' : 'bg-slate-50 border-transparent dark:bg-slate-800'}`}>
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isGroup ? 'bg-green-500 text-white' : 'bg-slate-200 text-slate-400 dark:bg-slate-700'}`}><Users className="w-4 h-4" /></div>
                                    <div className="text-left flex-1"><p className="text-xs font-black">{l.groupBooking}</p><p className="text-[9px] text-slate-500">{l.groupHelp}</p></div>
                                    <div className={`w-9 h-5 rounded-full p-1 transition-colors ${isGroup ? 'bg-green-500' : 'bg-slate-300 dark:bg-slate-600'}`}><div className={`w-3 h-3 bg-white rounded-full transition-all ${isGroup ? 'translate-x-4' : 'translate-x-0'}`} /></div>
                                </button>
                                <div className="flex gap-2">
                                    <button type="button" onClick={handleGPS} disabled={locating} className="flex-1 py-3 bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 transition-colors">
                                        {locating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Navigation className="w-3 h-3" />} {l.useGPS}
                                    </button>
                                    <button type="submit" className="flex-[1.5] py-3 bg-green-500 text-white rounded-2xl font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-green-100 dark:shadow-green-900/20">{l.findMachinery} <ArrowRight className="w-3 h-3" /></button>
                                </div>
                            </form>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {(stage === 'category' || stage === 'select' || stage === 'waiting_acceptance' || stage === 'payment') && (
                    <div className="absolute top-4 left-4 z-40 bg-white/90 dark:bg-slate-900/90 backdrop-blur px-4 py-2 rounded-full border border-slate-100 dark:border-slate-800 shadow-xl flex items-center gap-2">
                        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                        <p className="text-[10px] font-black uppercase tracking-tighter text-slate-600 dark:text-slate-300 truncate max-w-[150px]">{l.loc_fixed}: {location || 'Farm'}</p>
                    </div>
                )}

                {stage === 'category' && (
                    <SlidePanel>
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <button onClick={() => setStage('search')} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"><ArrowRight className="w-4 h-4 rotate-180" /></button>
                                <h3 className="text-lg font-black">{l.selectService}</h3>
                            </div>
                            <button onClick={resetAll} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full"><X className="w-4 h-4" /></button>
                        </div>
                        {isGroup && <div className="bg-green-500 text-white p-3 rounded-2xl mb-4 flex items-center gap-3 shadow-lg"><Users className="w-5 h-5" /><p className="text-xs font-black">{l.groupActive}</p></div>}
                        <div className="grid grid-cols-3 gap-2">{CATEGORIES.map(cat => (<button key={cat.id} onClick={() => handleCatSelect(cat)} className="flex flex-col items-center p-3 bg-slate-50 dark:bg-slate-800 rounded-2xl hover:border-green-400 border border-transparent transition-all group "><div className="w-10 h-10 bg-white dark:bg-slate-700 rounded-xl flex items-center justify-center mb-2 shadow-sm group-hover:scale-110"><cat.Icon className="w-5 h-5 text-green-600" /></div><h4 className="font-bold text-[10px] text-center">{getVal(cat.label)}</h4></button>))}</div>
                    </SlidePanel>
                )}

                {stage === 'select' && selectedCat && (
                    <SlidePanel>
                        <div className="flex items-center gap-3 mb-4">
                            <button onClick={() => setStage('category')} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full">
                                <ArrowRight className="w-4 h-4 rotate-180" />
                            </button>
                            <div>
                                <h3 className="text-lg font-black">{getVal(selectedCat.label)}</h3>
                                <p className="text-[10px] text-slate-500 font-bold">Select machinery & verified provider</p>
                            </div>
                        </div>
                        <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pb-4">
                            {machinesLoading ? (
                                <div className="flex flex-col items-center justify-center py-10 text-center">
                                    <Loader2 className="w-6 h-6 animate-spin text-green-600 mb-2" />
                                    <p className="text-xs font-bold text-slate-500">Loading available machinery...</p>
                                </div>
                            ) : categoryMachines.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-10 px-4 text-center bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800">
                                    <Tractor className="w-8 h-8 text-slate-400 mb-2" />
                                    <p className="text-xs font-black text-slate-700 dark:text-slate-200 mb-1">
                                        {availableMachines.length === 0
                                            ? 'No machinery listed yet'
                                            : 'No machinery available in this category'}
                                    </p>
                                    <p className="text-[11px] text-slate-500 mb-4 max-w-xs">
                                        {availableMachines.length === 0
                                            ? 'Nearby providers have not listed any available machines yet. Please check back soon.'
                                            : 'Try another category or check back later when providers mark machines available.'}
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setStage('category')}
                                        className="px-4 py-2 bg-green-500 text-white rounded-xl font-bold text-xs"
                                    >
                                        Choose Another Category
                                    </button>
                                </div>
                            ) : (
                                categoryMachines.map(m => (
                                    <button key={m.id} disabled={saving} onClick={() => handleBook(m)} className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-green-500 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all text-left group disabled:opacity-60">
                                        <div className="w-12 h-12 bg-slate-100 dark:bg-slate-700 rounded-xl flex items-center justify-center text-2xl shrink-0 overflow-hidden group-hover:scale-105 transition-transform">
                                            <img
                                                src={m.img || EQUIPMENT_PLACEHOLDER_IMG}
                                                alt={getVal(m.name)}
                                                onError={(e) => {
                                                    e.currentTarget.onerror = null;
                                                    e.currentTarget.src = EQUIPMENT_PLACEHOLDER_IMG;
                                                }}
                                                className="w-full h-full object-cover"
                                            />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-0.5 overflow-hidden">
                                                <h4 className="font-black text-xs truncate text-slate-900 dark:text-white">{getVal(m.name)}</h4>
                                                <Badge text={getVal(m.badge)} bc={m.bc} />
                                            </div>
                                            <p className="text-[10px] text-slate-500 truncate">{getVal(m.desc)}</p>
                                            <div className="flex items-center gap-1.5 mt-1">
                                                <span className="text-[10px] font-bold text-primary-600 bg-primary-50 dark:bg-primary-950/40 px-2 py-0.5 rounded-md truncate max-w-[170px]">
                                                    👤 {m.providerName}
                                                </span>
                                                <span className="text-[9px] font-bold text-slate-400">• {m.hp}</span>
                                            </div>
                                            <div className="flex items-center justify-between mt-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                                                <div className="flex items-center gap-2">
                                                    <StarRow rating={m.rating} size={2.5} />
                                                    <span className="text-[9px] font-bold text-slate-400">{getVal(m.eta)}</span>
                                                </div>
                                                <div className="text-right">
                                                    <p className="font-black text-sm text-green-600">
                                                        ₹{isGroup ? Math.round(m.price * 0.8) : m.price}
                                                        <span className="text-[8px] text-slate-400">/hr</span>
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>
                    </SlidePanel>
                )}

                {/* 2. Farmer sees waiting notification: "Booking Request Sent" / "Waiting for provider acceptance" */}
                {stage === 'waiting_acceptance' && selectedMachine && (
                    <SlidePanel>
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <button 
                                    onClick={() => setStage('select')} 
                                    className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"
                                >
                                    <ArrowRight className="w-4 h-4 rotate-180" />
                                </button>
                                <div>
                                    <h3 className="text-lg font-black text-slate-900 dark:text-white">
                                        {l.bookingRequestSent}
                                    </h3>
                                    <p className="text-[11px] font-medium text-slate-500">
                                        {bookingStatus === 'ACCEPTED'
                                            ? l.requestAccepted
                                            : bookingStatus === 'REJECTED'
                                            ? l.requestRejected
                                            : l.waitingAcceptance}
                                    </p>
                                </div>
                            </div>
                            <button onClick={resetAll} className="p-2 bg-slate-100 dark:bg-slate-800 rounded-full">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Status Alert Banner */}
                        {bookingStatus === 'PENDING' && (
                            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-4 rounded-2xl mb-4 flex items-start gap-3">
                                <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black text-amber-800 dark:text-amber-300">
                                            {l.bookingRequestSent}
                                        </span>
                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 animate-pulse">
                                            PENDING
                                        </span>
                                    </div>
                                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-1 font-medium">
                                        {l.waitingAcceptance}
                                    </p>
                                </div>
                            </div>
                        )}

                        {bookingStatus === 'ACCEPTED' && (
                            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-4 rounded-2xl mb-4 flex items-start gap-3 animate-in fade-in zoom-in-95 duration-300">
                                <div className="w-9 h-9 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-md">
                                    <CheckCircle2 className="w-5 h-5" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black text-emerald-800 dark:text-emerald-300">
                                            Request Accepted!
                                        </span>
                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-200 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200">
                                            ACCEPTED
                                        </span>
                                    </div>
                                    <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 mt-1">
                                        {l.requestAccepted}
                                    </p>
                                </div>
                            </div>
                        )}

                        {bookingStatus === 'REJECTED' && (
                            <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 p-4 rounded-2xl mb-4 flex items-start gap-3 animate-in fade-in zoom-in-95 duration-300">
                                <div className="w-9 h-9 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-md">
                                    <X className="w-5 h-5" />
                                </div>
                                <div className="flex-1">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-black text-rose-800 dark:text-rose-300">
                                            Request Rejected
                                        </span>
                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-200 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200">
                                            REJECTED
                                        </span>
                                    </div>
                                    <p className="text-xs font-bold text-rose-700 dark:text-rose-400 mt-1">
                                        {l.requestRejected}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Booking Details Card */}
                        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 mb-4 space-y-2 border border-slate-100 dark:border-slate-800 text-xs">
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500 font-medium">{l.provider}:</span>
                                <span className="font-black text-slate-900 dark:text-white">
                                    {selectedMachine.providerName || 'Provider'}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500 font-medium">Tractor / Machine:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                    {getVal(selectedMachine.name)} ({selectedMachine.hp || '45 HP'})
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500 font-medium">{l.service}:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">
                                    {selectedCat ? getVal(selectedCat.label) : (activeBooking?.category || 'Land Prep')}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500 font-medium">Location:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                                    {location || village || 'Farm'} ({plotNo || 'Plot #1'})
                                </span>
                            </div>
                            <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-700">
                                <span className="text-slate-500 font-medium">{l.estCost}:</span>
                                <span className="text-base font-black text-green-600">
                                    ₹{finalTotal}
                                </span>
                            </div>
                        </div>

                        {/* Dynamic Action Button depending on status */}
                        {bookingStatus === 'ACCEPTED' && (
                            <button
                                onClick={() => setStage('payment')}
                                className="w-full py-3.5 bg-green-600 hover:bg-green-700 text-white rounded-2xl font-black text-xs shadow-xl flex items-center justify-center gap-2 transition-transform active:scale-95"
                            >
                                <span>{l.proceedToPayment}</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        )}

                        {bookingStatus === 'REJECTED' && (
                            <button
                                onClick={() => {
                                    setBookingStatus('PENDING');
                                    setActiveBookingId(null);
                                    hydratedBookingIdRef.current = null;
                                    clearBookingParam();
                                    setStage(selectedCat ? 'select' : 'search');
                                }}
                                className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 rounded-2xl font-black text-xs shadow-xl flex items-center justify-center gap-2 transition-transform active:scale-95"
                            >
                                <span>{l.selectAnotherProvider}</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        )}

                        {bookingStatus === 'PENDING' && (
                            <div className="text-center py-1">
                                <p className="text-[11px] text-slate-400 italic">
                                    The request is in the provider's Incoming Assignments.
                                </p>
                            </div>
                        )}
                    </SlidePanel>
                )}

                {/* 6. Payment Method: appears ONLY after provider accepts */}
                {stage === 'payment' && selectedMachine && (
                    <SlidePanel>
                        <div className="flex items-center gap-3 mb-4">
                            <button onClick={() => setStage('waiting_acceptance')} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"><ArrowRight className="w-4 h-4 rotate-180" /></button>
                            <div>
                                <h3 className="text-lg font-black">{l.paymentMethod}</h3>
                                <p className="text-[10px] text-slate-500 font-bold">Booking accepted by {selectedMachine.providerName}</p>
                            </div>
                        </div>
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-4 mb-4 border border-dashed border-slate-300 dark:border-slate-700">
                            <div className="flex justify-between items-center mb-1"><span className="text-[10px] font-bold text-slate-500">{l.rate}</span><span className="text-xs font-black">₹{hourlyRate}/hr</span></div>
                            <div className="flex justify-between items-center mb-1"><span className="text-[10px] font-bold text-slate-500">{l.estTime}</span><span className="text-xs font-black">{finalHours} hrs</span></div>
                            <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-700"><span className="text-xs font-black">{l.total}</span><span className="text-xl font-black text-green-600">₹{finalTotal}</span></div>
                        </div>
                        <div className="space-y-2">
                            <button disabled={saving} onClick={() => handlePay('wallet')} className={`w-full flex items-center gap-3 p-4 rounded-2xl border transition-all text-left disabled:opacity-60 ${paymentMode === 'wallet' ? 'bg-primary-50/70 dark:bg-primary-950/30 border-primary-500' : 'bg-slate-50 dark:bg-slate-800 hover:border-primary-500'}`}>
                                <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-900/40 flex items-center justify-center"><WalletIcon className="w-5 h-5 text-primary-600" /></div>
                                <div className="flex-1 text-left">
                                    <p className="text-xs font-black">{l.walletPay}</p>
                                    <p className="text-[9px] text-slate-500">Balance: ₹{balance.toLocaleString()}</p>
                                </div>
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-primary-100 text-primary-700">Default</span>
                            </button>
                            <button disabled={saving} onClick={() => handlePay('cash')} className={`w-full flex items-center gap-3 p-4 rounded-2xl border transition-all text-left disabled:opacity-60 ${paymentMode === 'cash' ? 'bg-green-50/70 dark:bg-green-950/30 border-green-500' : 'bg-slate-50 dark:bg-slate-800 hover:border-green-500'}`}><div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center text-green-600 font-black">₹</div><div className="text-left"><p className="text-xs font-black">{l.cashUPI}</p><p className="text-[9px] text-slate-500">Pay directly after service</p></div></button>
                            <button disabled={saving} onClick={() => handlePay('credit')} className={`w-full flex items-center gap-3 p-4 rounded-2xl border transition-all text-left disabled:opacity-60 ${paymentMode === 'credit' ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-500' : 'bg-slate-50 dark:bg-slate-800 hover:border-amber-500'}`}><div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center"><ShieldCheck className="w-5 h-5 text-amber-600" /></div><div className="text-left"><p className="text-xs font-black">{l.kisanCredit}</p><p className="text-[9px] text-slate-500">{l.payLaterDesc}</p></div></button>
                        </div>
                    </SlidePanel>
                )}

                {/* 7. Tractor Arrival or Scheduling: displays provider details, tractor details, booking details */}
                {stage === 'arriving' && selectedMachine && (
                    <SlidePanel>
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <button onClick={() => setStage('payment')} className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"><ArrowRight className="w-4 h-4 rotate-180" /></button>
                                <div>
                                    <h3 className="text-lg font-black text-green-600 flex items-center gap-2">
                                        <span>🚜</span> {l.arriving}
                                    </h3>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                                            {l.scheduled}
                                        </span>
                                        <span className="text-[9px] font-bold text-slate-400">
                                            ID: {activeBookingId}
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <div className="text-right bg-black text-white px-3 py-1 rounded-xl">
                                <p className="text-[9px] opacity-60 uppercase">{l.eta}</p>
                                <p className="font-black text-sm">{getVal(selectedMachine.eta)}</p>
                            </div>
                        </div>

                        {/* Provider and Driver Details */}
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-3 flex items-center gap-3 mb-3 border border-slate-100 dark:border-slate-700">
                            <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center text-white font-black text-sm shrink-0">
                                {selectedMachine.providerName ? selectedMachine.providerName[0] : DRIVER.avatar}
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="font-black text-xs truncate">
                                    {selectedMachine.providerName || getVal(DRIVER.name)}
                                </h4>
                                <p className="text-[9px] text-slate-500 truncate">
                                    {getVal(selectedMachine.name)} ({selectedMachine.hp || '45 HP'}) • {getVal(DRIVER.distance)}
                                </p>
                                <p className="text-[9px] text-slate-400 truncate">
                                    📞 {selectedMachine.providerPhone || DRIVER.phone}
                                </p>
                            </div>
                            <button onClick={handleCall} className="w-9 h-9 bg-green-500 rounded-full flex items-center justify-center shadow-lg hover:scale-105 transition-all shrink-0">
                                <Phone className="w-4 h-4 text-white" />
                            </button>
                        </div>

                        {/* Booking Details Summary */}
                        <div className="bg-slate-50 dark:bg-slate-800 rounded-2xl p-3 mb-3 text-xs space-y-1.5 border border-slate-100 dark:border-slate-700">
                            <div className="flex justify-between text-slate-500 font-medium">
                                <span>{l.service}:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">{selectedCat ? getVal(selectedCat.label) : (activeBooking?.category || 'Land Prep')}</span>
                            </div>
                            <div className="flex justify-between text-slate-500 font-medium">
                                <span>Location:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[200px]">{location || village || 'Farm'} ({plotNo || 'Plot #1'})</span>
                            </div>
                            <div className="flex justify-between text-slate-500 font-medium">
                                <span>Payment Mode:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-200">{(activeBooking?.paymentMode || paymentMode) === 'wallet' ? l.walletPay : (activeBooking?.paymentMode || paymentMode) === 'cash' ? l.cashUPI : l.kisanCredit}</span>
                            </div>
                            <div className="flex justify-between text-slate-500 font-medium pt-1 border-t border-slate-200 dark:border-slate-700">
                                <span>Total Charge:</span>
                                <span className="font-black text-green-600">₹{finalTotal}</span>
                            </div>
                        </div>

                        <div className="w-full py-3.5 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 rounded-2xl font-black text-xs text-center flex items-center justify-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" /> {l.waitingStart}
                        </div>

                        {/* Call Feedback Modal Layer */}
                        <AnimatePresence>
                            {showCallFeedback && (
                                <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                                    className="absolute inset-0 z-50 bg-white dark:bg-slate-900 rounded-[2rem] p-6 flex flex-col items-center justify-center text-center">
                                    <div className="w-16 h-16 bg-blue-50 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-4"><Phone className="w-8 h-8 text-blue-500" /></div>
                                    <h3 className="text-xl font-black mb-1">{l.callFeedbackTitle}</h3>
                                    <p className="text-slate-500 text-xs font-bold mb-6">{l.isComing}</p>

                                    <div className="w-full space-y-2 mb-6 text-left">
                                        {[
                                            { id: 'coming', label: l.coming, icon: ThumbsUp, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-900/20' },
                                            { id: 'busy', label: l.busy, icon: PhoneOff, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20' },
                                            { id: 'wait', label: l.lateReply, icon: Timer, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/20' }
                                        ].map(opt => (
                                            <button key={opt.id} onClick={() => setCallOutcome(opt.id)}
                                                className={`w-full flex items-center gap-3 p-4 rounded-2xl border transition-all ${callOutcome === opt.id ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 shadow-md' : 'border-transparent bg-slate-50 dark:bg-slate-800'}`}>
                                                <opt.icon className={`w-5 h-5 ${opt.color}`} />
                                                <span className="text-xs font-black">{opt.label}</span>
                                                {callOutcome === opt.id && <CheckCircle2 className="w-4 h-4 text-blue-500 ml-auto" />}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="flex gap-2 w-full">
                                        <button onClick={() => setShowCallFeedback(false)} className="flex-1 py-3 bg-slate-100 dark:bg-slate-700 rounded-xl font-bold text-xs">Skip</button>
                                        <button onClick={submitFeedback} disabled={!callOutcome} className="flex-[2] py-3 bg-blue-600 text-white rounded-xl font-black text-xs disabled:opacity-50">{l.submit}</button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </SlidePanel>
                )}

                {stage === 'inprogress' && (
                    <SlidePanel>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className={`text-lg font-black ${bookingStatus === 'WORK FINISHED' ? 'text-purple-600' : 'text-orange-500'}`}>
                                {bookingStatus === 'WORK FINISHED' ? l.workFinishedTitle : l.serviceStarted}
                            </h3>
                            {bookingStatus === 'WORK FINISHED'
                                ? <CheckCircle2 className="w-5 h-5 text-purple-600" />
                                : <Timer className="w-5 h-5 text-orange-500 animate-spin" />}
                        </div>
                        <div className="mb-5"><div className="flex justify-between mb-2"><span className="text-[10px] font-black">{l.workProgress}: {workProgress}%</span><span className="text-[10px] font-bold text-orange-500">~20 {l.minsLeft}</span></div>
                            <div className="h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"><motion.div className="h-full bg-green-500" animate={{ width: `${workProgress}%` }} /></div></div>
                        <p className="text-[10px] text-slate-400 font-bold mb-3 px-1 text-center italic">
                            {bookingStatus === 'WORK FINISHED' ? l.finishWorkPrompt : l.waitingWorkFinish}
                        </p>
                        <button
                            disabled={saving || bookingStatus !== 'WORK FINISHED'}
                            onClick={handleFinishWork}
                            className="w-full py-3.5 bg-green-500 text-white rounded-2xl font-black text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                            {saving
                                ? 'Completing...'
                                : bookingStatus === 'WORK FINISHED'
                                ? l.finishWorkBtn
                                : l.waitingWorkFinish}
                        </button>
                    </SlidePanel>
                )}

                {stage === 'completed' && (
                    <div className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
                        <motion.div initial={{ scale: 0.95 }} animate={{ scale: 1 }} className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm overflow-hidden border border-white/20">
                            <div className="bg-green-500 p-6 flex flex-col items-center text-white relative">
                                <CheckCircle2 className="w-12 h-12 mb-2" />
                                <h3 className="text-xl font-black">{l.complete}</h3>
                                <p className="text-3xl font-black mt-2">₹{finalTotal}</p>
                            </div>
                            <div className="p-5">
                                <h4 className="text-[10px] font-black uppercase text-slate-400 mb-3">{l.finalBill}</h4>
                                <div className="space-y-2 mb-6 bg-slate-50 dark:bg-slate-800 p-3 rounded-2xl">
                                    <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-500">{l.rate}</span><span>₹{hourlyRate}/hr</span></div>
                                    <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-500">{l.timeSpent}</span><span>{finalHours} hrs</span></div>
                                    <div className="h-px bg-slate-200 dark:bg-slate-700 my-1" />
                                    <div className="flex justify-between text-xs font-black"><span>{l.total}</span><span className="text-green-600">₹{finalTotal}</span></div>
                                </div>

                                <div className="flex flex-col items-center mb-6 py-4 border-y border-dashed border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-black text-slate-400 uppercase mb-3">{l.rateService}</p>
                                    <div className="flex gap-2">
                                        {[1, 2, 3, 4, 5].map(s => (
                                            <button key={s} onClick={() => {
                                                setUserRating(s);
                                                toast.success(lang === 'mr' ? 'धन्यवाद!' : 'Thank you for rating!');
                                            }} className="transition-transform active:scale-90">
                                                <Star className={`w-8 h-8 ${s <= userRating ? 'text-amber-400 fill-amber-400' : 'text-slate-200 dark:text-slate-700'}`} />
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2">
                                    <button onClick={resetAll} className="w-full py-3.5 bg-green-500 text-white rounded-2xl font-black text-xs shadow-lg">{l.bookNew}</button>
                                    <button onClick={handleDownloadReceipt} className="w-full py-3.5 bg-slate-100 dark:bg-slate-800 rounded-2xl font-black text-xs">{l.download}</button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};
export default TractorBooking;

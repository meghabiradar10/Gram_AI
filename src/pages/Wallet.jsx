import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Plus,
    ArrowUpRight,
    ArrowDownLeft,
    Wallet as WalletIcon,
    CreditCard,
    Smartphone,
    Download,
    CheckCircle2,
    X,
    Search,
    Filter,
    FileText,
    Building2,
    ArrowRight
} from 'lucide-react';
import { toast } from 'react-toastify';

import { useWallet } from '../context/WalletContext';
import { useAuth } from '../context/AuthContext';

const createTxId = () => Math.floor(Math.random() * 90000) + 10000;

const Wallet = () => {
    const { user } = useAuth();
    const { balance, transactions, addFunds, requestPayout } = useWallet();

    const [showAddMoney, setShowAddMoney] = useState(false);
    const [showPayoutModal, setShowPayoutModal] = useState(false);
    const [amount, setAmount] = useState('');
    const [payoutAmount, setPayoutAmount] = useState('');
    const [bankAccount, setBankAccount] = useState('HDFC Bank ****4102');
    const [isProcessing, setIsProcessing] = useState(false);
    const [paymentStep, setPaymentStep] = useState(1); // 1: Amount, 2: Razorpay Fake, 3: Success
    const [txId, setTxId] = useState('');

    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState('all'); // 'all' | 'credit' | 'debit'

    const isProvider = user?.role === 'provider';

    // Calculate quick stats dynamically from actual isolated transactions
    const totalCredits = useMemo(() => {
        return transactions
            .filter(t => t.type === 'credit')
            .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    }, [transactions]);

    const totalDebits = useMemo(() => {
        return transactions
            .filter(t => t.type === 'debit')
            .reduce((sum, t) => sum + Number(t.amount || 0), 0);
    }, [transactions]);

    // Filter transactions by search and type
    const filteredTransactions = useMemo(() => {
        return transactions.filter(tx => {
            const matchesQuery = searchQuery.trim() === '' ||
                (tx.title && tx.title.toLowerCase().includes(searchQuery.toLowerCase())) ||
                (tx.id && tx.id.toLowerCase().includes(searchQuery.toLowerCase())) ||
                (tx.category && tx.category.toLowerCase().includes(searchQuery.toLowerCase()));

            const matchesType = typeFilter === 'all' || tx.type === typeFilter;

            return matchesQuery && matchesType;
        });
    }, [transactions, searchQuery, typeFilter]);

    const handleAddMoney = async () => {
        if (isProcessing) return;
        const numAmount = Number(amount);
        if (!amount || Number.isNaN(numAmount) || numAmount <= 0) {
            return toast.error('Enter valid amount');
        }
        if (!Number.isInteger(numAmount)) {
            return toast.error('Please enter a whole rupee amount (no decimals)');
        }
        if (numAmount > 10000) {
            return toast.error('Maximum top-up limit is ₹10,000 per transaction');
        }

        setIsProcessing(true);
        setPaymentStep(2);
        try {
            const title = isProvider ? 'Wallet Deposit' : 'Wallet Refill (Demo Payment)';
            const success = await addFunds(numAmount, title);
            if (success) {
                setTxId(createTxId());
                setPaymentStep(3);
            } else {
                setPaymentStep(1);
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const handleExecutePayout = async (e) => {
        e.preventDefault();
        if (isProcessing) return;
        const amt = Number(payoutAmount);
        if (!amt || Number.isNaN(amt) || amt <= 0) {
            return toast.error("Enter a valid payout amount");
        }
        if (!Number.isInteger(amt)) {
            return toast.error("Payout amount must be a whole rupee integer");
        }
        if (amt > balance) {
            return toast.error("Requested amount exceeds available balance");
        }

        setIsProcessing(true);
        try {
            const success = await requestPayout(amt, bankAccount);
            if (success) {
                setShowPayoutModal(false);
                setPayoutAmount('');
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const downloadReceipt = async (tx) => {
        try {
            const { jsPDF } = await import('jspdf');
            const doc = new jsPDF();
            const primaryColor = [22, 163, 74];
            doc.setFillColor(...primaryColor);
            doc.rect(0, 0, 210, 35, 'F');

            doc.setTextColor(255, 255, 255);
            doc.setFontSize(22);
            doc.setFont('helvetica', 'bold');
            doc.text('GramAI Official Receipt', 20, 22);

            doc.setTextColor(30, 41, 59);
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.text(`Receipt ID: ${tx.id}`, 20, 50);
            doc.text(`User: ${user?.name || 'GramAI User'} (${user?.role?.toUpperCase() || 'FARMER'})`, 20, 58);
            doc.text(`Date: ${new Date(tx.createdAt || tx.date).toLocaleString()}`, 20, 66);
            doc.text(`Transaction Type: ${tx.type?.toUpperCase()}`, 20, 74);
            doc.text(`Description: ${tx.title}`, 20, 82);

            doc.setDrawColor(203, 213, 225);
            doc.line(20, 92, 190, 92);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(16);
            const isCredit = tx.type === 'credit';
            doc.text(`Total Amount: ${isCredit ? '+' : '-'}₹${Math.abs(tx.amount).toLocaleString()}`, 20, 108);

            doc.setFontSize(9);
            doc.setFont('helvetica', 'italic');
            doc.setTextColor(100, 116, 139);
            doc.text('This receipt was automatically generated and verified by GramAI Escrow Platform.', 20, 140);
            doc.text('Support Helpline: 1800-GRM-PRO-AGRI', 20, 148);

            doc.save(`GramAI_Receipt_${tx.id}.pdf`);
            toast.success('Receipt PDF downloaded!');
        } catch (e) {
            console.error("PDF generation failed:", e);
            toast.error("Failed to generate PDF receipt.");
        }
    };

    const formatCsvDate = (value) => {
        if (value === null || value === undefined || value === '') return '';
        let date;
        if (typeof value?.toDate === 'function') {
            date = value.toDate();
        } else if (typeof value?.toMillis === 'function') {
            date = new Date(value.toMillis());
        } else if (typeof value?.seconds === 'number') {
            date = new Date(value.seconds * 1000);
        } else {
            date = new Date(value);
        }
        return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString();
    };

    const escapeCsvCell = (value) => {
        const raw = value === null || value === undefined ? '' : String(value);
        const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
        if (/[",\r\n]/.test(safe)) {
            return `"${safe.replace(/"/g, '""')}"`;
        }
        return safe;
    };

    const handleExportCSV = () => {
        if (!transactions || transactions.length === 0) {
            return toast.info('No transactions to export.');
        }
        const headers = "Transaction_ID,Date,Title,Amount,Type,Status";
        const rows = transactions.map((tx) => [
            tx.id,
            formatCsvDate(tx.createdAt || tx.date),
            tx.title,
            tx.amount,
            tx.type,
            tx.status || 'Success'
        ].map(escapeCsvCell).join(','));

        const blob = new Blob([[headers, ...rows].join("\n")], { type: 'text/csv;charset=utf-8;' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `GramAI_${user?.role || 'user'}_transactions.csv`;
        a.click();
        toast.success('CSV Export Started');
    };

    return (
        <div className="space-y-8 pb-12">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column: Balance & Quick Stats */}
                <div className="lg:col-span-1 space-y-8">
                    <motion.div
                        initial={{ scale: 0.95, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="bg-gradient-to-br from-primary-600 to-green-700 p-8 rounded-[40px] text-white shadow-2xl shadow-primary-600/30 relative overflow-hidden"
                    >
                        <div className="absolute top-0 right-0 p-8 opacity-10">
                            <WalletIcon className="w-32 h-32" />
                        </div>
                        <div className="relative">
                            <div className="flex items-center justify-between mb-1">
                                <p className="text-white/80 font-semibold text-sm">
                                    {isProvider ? 'Fleet Earnings Balance' : 'Available Balance'}
                                </p>
                                <span className="text-[10px] uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full font-bold">
                                    {user?.role || 'User'}
                                </span>
                            </div>
                            <h2 className="text-5xl font-black mb-8">₹{balance.toLocaleString()}</h2>
                            
                            <div className="flex flex-wrap gap-3">
                                {isProvider ? (
                                    <>
                                        <button
                                            onClick={() => setShowPayoutModal(true)}
                                            className="bg-white text-primary-700 font-bold px-5 py-3 rounded-2xl flex items-center gap-2 hover:bg-primary-50 transition-all active:scale-95 shadow-md text-sm"
                                        >
                                            <Building2 className="w-4 h-4" /> Bank Payout
                                        </button>
                                        <button
                                            onClick={() => setShowAddMoney(true)}
                                            className="bg-white/20 backdrop-blur-md text-white font-bold px-4 py-3 rounded-2xl flex items-center gap-1.5 hover:bg-white/30 transition-all text-sm"
                                        >
                                            <Plus className="w-4 h-4" /> Top-up
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        onClick={() => setShowAddMoney(true)}
                                        className="bg-white text-primary-700 font-bold px-6 py-3 rounded-2xl flex items-center gap-2 hover:bg-primary-50 transition-all active:scale-95 shadow-md"
                                    >
                                        <Plus className="w-5 h-5" /> Add Money
                                    </button>
                                )}
                                
                                <button
                                    onClick={handleExportCSV}
                                    title="Export Transactions CSV"
                                    className="bg-white/20 backdrop-blur-md text-white font-bold p-3 rounded-2xl flex items-center justify-center hover:bg-white/30 transition-all"
                                >
                                    <Download className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                    </motion.div>

                    <div className="glass-card p-8 rounded-3xl space-y-6">
                        <h4 className="text-xl font-bold">Quick Stats</h4>
                        <div className="space-y-4">
                            <div className="flex items-center justify-between p-4 bg-green-50 dark:bg-green-950/20 rounded-2xl">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-green-100 dark:bg-green-900 text-green-600 rounded-lg">
                                        <ArrowDownLeft className="w-5 h-5" />
                                    </div>
                                    <span className="text-sm font-bold">
                                        {isProvider ? 'Rental Earnings' : 'Total In'}
                                    </span>
                                </div>
                                <span className="text-lg font-bold text-green-600">
                                    +₹{totalCredits.toLocaleString()}
                                </span>
                            </div>

                            <div className="flex items-center justify-between p-4 bg-red-50 dark:bg-red-950/20 rounded-2xl">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-red-100 dark:bg-red-900 text-red-600 rounded-lg">
                                        <ArrowUpRight className="w-5 h-5" />
                                    </div>
                                    <span className="text-sm font-bold">
                                        {isProvider ? 'Payouts / Out' : 'Total Out'}
                                    </span>
                                </div>
                                <span className="text-lg font-bold text-red-600">
                                    -₹{totalDebits.toLocaleString()}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column: Transaction History */}
                <div className="lg:col-span-2 glass-card p-8 rounded-[40px] flex flex-col">
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
                        <div>
                            <h4 className="text-2xl font-black">Transaction History</h4>
                            <p className="text-xs text-slate-400 mt-0.5">
                                Showing transactions for {user?.name} ({user?.role})
                            </p>
                        </div>

                        <div className="flex items-center gap-2 w-full md:w-auto">
                            <div className="relative flex-1 md:flex-initial">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search transactions..."
                                    className="pl-10 pr-4 py-2 bg-slate-100 dark:bg-slate-800 border-none rounded-xl text-sm outline-none w-full md:w-56"
                                />
                            </div>

                            <div className="flex bg-slate-100 dark:bg-slate-800 rounded-xl p-1 gap-1">
                                {['all', 'credit', 'debit'].map((t) => (
                                    <button
                                        key={t}
                                        onClick={() => setTypeFilter(t)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-all ${
                                            typeFilter === t
                                                ? 'bg-white dark:bg-slate-700 shadow-sm text-primary-600'
                                                : 'text-slate-400 hover:text-slate-600'
                                        }`}
                                    >
                                        {t === 'all' ? 'All' : t === 'credit' ? 'In (+)' : 'Out (-)'}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4 overflow-y-auto max-h-[600px] pr-2">
                        {filteredTransactions.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                                <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-3xl flex items-center justify-center text-slate-400 mb-4">
                                    <WalletIcon className="w-8 h-8 opacity-60" />
                                </div>
                                <h5 className="font-bold text-lg text-slate-700 dark:text-slate-200">
                                    No transactions yet
                                </h5>
                                <p className="text-sm text-slate-400 max-w-sm mt-1">
                                    {isProvider
                                        ? "Your equipment rental payments and bank payouts will appear here automatically."
                                        : "Your wallet refills and equipment booking payments will appear here."}
                                </p>
                            </div>
                        ) : (
                            filteredTransactions.map((tx) => (
                                <div
                                    key={tx.id}
                                    className="flex items-center justify-between p-5 bg-slate-50 dark:bg-slate-800/50 rounded-[28px] hover:bg-slate-100 dark:hover:bg-slate-800 transition-all group"
                                >
                                    <div className="flex items-center gap-4">
                                        <div
                                            className={`p-3 rounded-2xl ${
                                                tx.type === 'credit'
                                                    ? 'bg-green-100 text-green-600 dark:bg-green-950/40 dark:text-green-400'
                                                    : 'bg-red-100 text-red-600 dark:bg-red-950/40 dark:text-red-400'
                                            }`}
                                        >
                                            {tx.type === 'credit' ? (
                                                <ArrowDownLeft className="w-6 h-6" />
                                            ) : (
                                                <ArrowUpRight className="w-6 h-6" />
                                            )}
                                        </div>
                                        <div>
                                            <h5 className="font-bold text-slate-800 dark:text-slate-100 text-sm md:text-base">
                                                {tx.title}
                                            </h5>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                {new Date(tx.createdAt || tx.date).toLocaleDateString()} • Ref #{tx.id}
                                                {tx.category ? ` • ${tx.category}` : ''}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-4 md:gap-6">
                                        <div className="text-right">
                                            <p
                                                className={`text-base md:text-lg font-black ${
                                                    tx.type === 'credit' ? 'text-green-600' : 'text-red-600'
                                                }`}
                                            >
                                                {tx.type === 'credit' ? '+' : '-'}₹{Math.abs(tx.amount).toLocaleString()}
                                            </p>
                                            <p className="text-[10px] font-bold uppercase text-slate-400">
                                                {tx.status || tx.type}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => downloadReceipt(tx)}
                                            title="Download PDF Receipt"
                                            className="p-2 text-primary-600 hover:bg-primary-50 dark:hover:bg-primary-950/30 rounded-xl transition-all"
                                        >
                                            <FileText className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* Refill / Add Money Modal */}
            <AnimatePresence>
                {showAddMoney && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => !isProcessing && setShowAddMoney(false)}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.9, opacity: 0, y: 20 }}
                            className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[40px] shadow-2xl overflow-hidden"
                        >
                            <div className="bg-primary-600 p-8 text-white relative">
                                {!isProcessing && (
                                    <button
                                        onClick={() => setShowAddMoney(false)}
                                        className="absolute top-6 right-6 p-2 bg-white/10 hover:bg-white/20 rounded-full transition-all"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                )}
                                <h3 className="text-2xl font-bold mb-2">
                                    {isProvider ? 'Add Deposit to Fleet Account' : 'Refill Wallet'}
                                </h3>
                                <p className="text-white/70 text-sm">
                                    {isProvider
                                        ? 'Add simulated security deposit or account credit (demo)'
                                        : 'Enter amount for simulated payment (no real money)'}
                                </p>
                            </div>

                            <div className="p-8">
                                {paymentStep === 1 && (
                                    <div className="space-y-6">
                                        <div>
                                            <label className="text-sm font-bold text-slate-500 mb-2 block">Amount (₹)</label>
                                            <input
                                                type="number"
                                                step="1"
                                                min="1"
                                                max="10000"
                                                disabled={isProcessing}
                                                value={amount}
                                                onChange={(e) => setAmount(e.target.value)}
                                                placeholder="e.g. 5000"
                                                className="w-full text-4xl font-black bg-slate-50 dark:bg-slate-800 border-none rounded-2xl p-6 outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-60"
                                            />
                                        </div>
                                        <div className="grid grid-cols-3 gap-3">
                                            {[500, 1000, 5000].map(val => (
                                                <button
                                                    key={val}
                                                    type="button"
                                                    disabled={isProcessing}
                                                    onClick={() => setAmount(val.toString())}
                                                    className="py-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-sm font-bold hover:bg-primary-50 dark:hover:bg-primary-950/30 transition-all border border-transparent hover:border-primary-500/30 disabled:opacity-60"
                                                >
                                                    +₹{val}
                                                </button>
                                            ))}
                                        </div>
                                        <button
                                            type="button"
                                            disabled={isProcessing}
                                            onClick={handleAddMoney}
                                            className="btn-primary w-full py-4 text-lg disabled:opacity-60"
                                        >
                                            {isProcessing ? 'Processing...' : 'Proceed to Pay'}
                                        </button>
                                    </div>
                                )}

                                {paymentStep === 2 && (
                                    <div className="flex flex-col items-center justify-center py-8 space-y-6 text-center">
                                        <div className="w-20 h-20 border-4 border-primary-100 border-t-primary-600 rounded-full animate-spin"></div>
                                        <div>
                                            <h4 className="text-xl font-bold mb-1">Processing Payment</h4>
                                            <p className="text-slate-500">Do not close this window or press back.</p>
                                        </div>
                                        <div className="flex items-center gap-4 p-4 bg-slate-100 dark:bg-slate-800 rounded-2xl w-full">
                                            <div className="p-3 bg-white dark:bg-slate-700 rounded-xl shadow-sm">
                                                <Smartphone className="w-6 h-6 text-primary-600" />
                                            </div>
                                            <div className="text-left">
                                                <p className="text-xs font-bold text-slate-400 uppercase">Redirecting to</p>
                                                <p className="font-black text-blue-600">SIMULATED PAYMENT (DEMO)</p>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {paymentStep === 3 && (
                                    <div className="flex flex-col items-center justify-center py-8 space-y-6 text-center">
                                        <div className="w-24 h-24 bg-green-100 dark:bg-green-950/50 rounded-full flex items-center justify-center text-green-600 animate-bounce">
                                            <CheckCircle2 className="w-12 h-12" />
                                        </div>
                                        <div>
                                            <h4 className="text-2xl font-black mb-1">Success!</h4>
                                            <p className="text-slate-500">₹{amount} has been added to your wallet.</p>
                                            <p className="text-xs text-primary-600 font-bold mt-2">
                                                TX ID: #GRAM-{txId}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => {
                                                setShowAddMoney(false);
                                                setPaymentStep(1);
                                                setAmount('');
                                            }}
                                            className="btn-primary w-full py-4"
                                        >
                                            Back to Wallet
                                        </button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Provider Bank Payout Modal */}
            <AnimatePresence>
                {showPayoutModal && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setShowPayoutModal(false)}
                            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        />
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.9, opacity: 0, y: 20 }}
                            className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-[40px] shadow-2xl overflow-hidden p-8"
                        >
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 bg-primary-100 dark:bg-primary-950/30 rounded-2xl text-primary-600">
                                        <Building2 className="w-6 h-6" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-black">Request Bank Payout</h3>
                                        <p className="text-xs text-slate-500">Withdraw fleet earnings to bank</p>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setShowPayoutModal(false)}
                                    className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <form onSubmit={handleExecutePayout} className="space-y-5">
                                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800">
                                    <p className="text-xs text-slate-400 font-bold uppercase mb-1">Available for Payout</p>
                                    <p className="text-2xl font-black text-green-600">₹{balance.toLocaleString()}</p>
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-1.5">
                                        Withdrawal Amount (₹)
                                    </label>
                                    <input
                                        type="number"
                                        step="1"
                                        min="1"
                                        disabled={isProcessing}
                                        value={payoutAmount}
                                        onChange={(e) => setPayoutAmount(e.target.value)}
                                        placeholder={`Max ₹${balance}`}
                                        max={Math.floor(balance)}
                                        className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-800 rounded-2xl font-bold text-lg outline-none focus:ring-2 focus:ring-primary-500 border border-transparent disabled:opacity-60"
                                        required
                                    />
                                </div>

                                <div>
                                    <label className="text-xs font-bold text-slate-500 uppercase block mb-1.5">
                                        Destination Bank Account
                                    </label>
                                    <select
                                        value={bankAccount}
                                        disabled={isProcessing}
                                        onChange={(e) => setBankAccount(e.target.value)}
                                        className="w-full px-5 py-3.5 bg-slate-50 dark:bg-slate-800 rounded-2xl font-medium text-sm outline-none border border-slate-200 dark:border-slate-700 disabled:opacity-60"
                                    >
                                        <option value="HDFC Bank ****4102">HDFC Bank A/c ****4102 (Primary)</option>
                                        <option value="State Bank of India ****8821">State Bank of India A/c ****8821</option>
                                        <option value="Bank of Maharashtra ****1290">Bank of Maharashtra A/c ****1290</option>
                                    </select>
                                </div>

                                <p className="text-[11px] text-slate-400">
                                    Payouts are processed instantly via IMPS / NEFT directly to your verified account.
                                </p>

                                <button
                                    type="submit"
                                    disabled={isProcessing}
                                    className="btn-primary w-full py-4 text-base font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                                >
                                    {isProcessing ? 'Processing...' : 'Confirm Payout'} <ArrowRight className="w-5 h-5" />
                                </button>
                            </form>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default Wallet;

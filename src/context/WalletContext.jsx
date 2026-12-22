import React, { createContext, useContext, useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from './AuthContext';
import {
    subscribeWallet,
    subscribeTransactions,
    topUp,
    spend,
    payout,
    payRental
} from '../services/walletService';

const WalletContext = createContext();

const getWalletErrorMessage = (error, fallback) => {
    if (error?.message === 'INSUFFICIENT_BALANCE') {
        return 'Insufficient Wallet Balance!';
    }
    if (error?.message === 'PROVIDER_WALLET_MISSING') {
        return 'Provider wallet not set up yet';
    }
    return error?.message || fallback;
};

export const WalletProvider = ({ children }) => {
    const { user } = useAuth();
    const uid = user?.id || null;

    const [walletState, setWalletState] = useState({
        uid: null,
        balance: 0,
        transactions: []
    });

    useEffect(() => {
        if (!uid) return;

        let cancelled = false;

        const unsubWallet = subscribeWallet(
            uid,
            (walletData) => {
                if (cancelled) return;
                setWalletState((prev) => ({
                    uid,
                    balance: walletData.balance,
                    transactions: prev.uid === uid ? prev.transactions : []
                }));
            },
            (err) => {
                console.error('Wallet subscription error:', err);
            }
        );

        const unsubTx = subscribeTransactions(
            uid,
            (txList) => {
                if (cancelled) return;
                setWalletState((prev) => ({
                    uid,
                    balance: prev.uid === uid ? prev.balance : 0,
                    transactions: txList
                }));
            },
            (err) => {
                console.error('Transactions subscription error:', err);
            }
        );

        return () => {
            cancelled = true;
            unsubWallet();
            unsubTx();
        };
    }, [uid]);

    const balance = uid && walletState.uid === uid ? walletState.balance : 0;
    const transactions = uid && walletState.uid === uid ? walletState.transactions : [];

    const addFunds = async (amount, title = 'Deposit') => {
        if (!uid) {
            toast.error('Please log in first!');
            return false;
        }
        const numAmount = Number(amount);
        if (!Number.isFinite(numAmount) || numAmount <= 0) {
            toast.error('Enter a valid amount!');
            return false;
        }
        if (!Number.isInteger(numAmount)) {
            toast.error('Please enter a whole rupee amount (no decimals)');
            return false;
        }
        if (numAmount > 10000) {
            toast.error('Maximum top-up is ₹10,000 per transaction');
            return false;
        }

        try {
            await topUp(uid, numAmount, title);
            toast.success(`₹${numAmount.toLocaleString()} Added to Wallet!`);
            return true;
        } catch (err) {
            toast.error(getWalletErrorMessage(err, 'Failed to add funds'));
            return false;
        }
    };

    const spendFunds = async (amount, title = 'Service Payment', metadataOrCategory = 'market') => {
        if (!uid) {
            toast.error('Please log in first!');
            return false;
        }
        const numAmount = Number(amount);
        if (!Number.isFinite(numAmount) || numAmount <= 0) {
            toast.error('Enter a valid payment amount!');
            return false;
        }
        if (!Number.isInteger(numAmount)) {
            toast.error('Payment amount must be a whole rupee integer');
            return false;
        }

        const isStringCategory = typeof metadataOrCategory === 'string';
        const category = isStringCategory
            ? metadataOrCategory
            : (metadataOrCategory?.category || 'market');
        const extra = isStringCategory ? {} : (metadataOrCategory || {});

        try {
            await spend(uid, numAmount, title, category, extra);
            toast.info(`₹${numAmount.toLocaleString()} Deducted from Wallet.`);
            return true;
        } catch (err) {
            toast.error(getWalletErrorMessage(err, 'Payment failed'));
            return false;
        }
    };

    const requestPayout = async (amount, details = 'HDFC Bank ****4102') => {
        if (!uid || user?.role !== 'provider') {
            toast.error('Only providers can request bank payouts!');
            return false;
        }
        const numAmount = Number(amount);
        if (!Number.isFinite(numAmount) || numAmount <= 0) {
            toast.error('Enter a valid payout amount!');
            return false;
        }
        if (!Number.isInteger(numAmount)) {
            toast.error('Payout amount must be a whole rupee integer');
            return false;
        }

        try {
            await payout(uid, numAmount, `Bank Payout (${details})`);
            toast.success(`Payout of ₹${numAmount.toLocaleString()} initiated successfully!`);
            return true;
        } catch (err) {
            toast.error(getWalletErrorMessage(err, 'Payout request failed'));
            return false;
        }
    };

    const payForRental = async ({ farmerId, providerId, bookingId, title }) => {
        const effectiveFarmerId = farmerId || uid;
        if (!effectiveFarmerId) {
            toast.error('Please log in first!');
            return false;
        }

        try {
            await payRental({
                farmerId: effectiveFarmerId,
                providerId,
                bookingId,
                title
            });
            toast.success('Rental payment completed via wallet!');
            return true;
        } catch (err) {
            toast.error(getWalletErrorMessage(err, 'Rental payment failed'));
            return false;
        }
    };

    return (
        <WalletContext.Provider
            value={{
                balance,
                transactions,
                addFunds,
                spendFunds,
                requestPayout,
                payForRental
            }}
        >
            {children}
        </WalletContext.Provider>
    );
};

export const useWallet = () => {
    const context = useContext(WalletContext);
    if (!context) throw new Error('useWallet must be used within WalletProvider');
    return context;
};

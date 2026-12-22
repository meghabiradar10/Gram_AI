import {
    collection,
    doc,
    getDoc,
    setDoc,
    query,
    orderBy,
    limit,
    onSnapshot,
    serverTimestamp,
    writeBatch,
    runTransaction,
    increment
} from 'firebase/firestore';
import { db } from '../firebase';
import { createNotificationInBatch } from './notificationService';

const WALLETS_COLLECTION = 'wallets';
const TRANSACTIONS_SUBCOLLECTION = 'transactions';
const BOOKINGS_COLLECTION = 'bookings';

const toPlainMillis = (value) => {
    if (value === null || value === undefined) return Date.now();
    if (typeof value.toMillis === 'function') return value.toMillis();
    if (typeof value.seconds === 'number') return value.seconds * 1000;
    if (typeof value === 'number') return value;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? Date.now() : parsed;
};

export const ensureWallet = async (uid) => {
    if (!uid) return;
    const walletRef = doc(db, WALLETS_COLLECTION, uid);
    const snap = await getDoc(walletRef);
    if (!snap.exists()) {
        await setDoc(walletRef, {
            balance: 0,
            updatedAt: serverTimestamp()
        });
    }
};

export const subscribeWallet = (uid, onData, onError) => {
    if (!uid) {
        onData?.({ balance: 0, updatedAt: null });
        return () => {};
    }

    const walletRef = doc(db, WALLETS_COLLECTION, uid);
    return onSnapshot(
        walletRef,
        (snapshot) => {
            if (!snapshot.exists()) {
                onData?.({ balance: 0, updatedAt: null });
                return;
            }
            const data = snapshot.data();
            onData?.({
                balance: Number(data.balance || 0),
                updatedAt: toPlainMillis(data.updatedAt)
            });
        },
        (error) => {
            onError?.(error);
        }
    );
};

export const subscribeTransactions = (uid, onData, onError) => {
    if (!uid) {
        onData?.([]);
        return () => {};
    }

    const q = query(
        collection(db, WALLETS_COLLECTION, uid, TRANSACTIONS_SUBCOLLECTION),
        orderBy('createdAt', 'desc'),
        limit(50)
    );

    return onSnapshot(
        q,
        (snapshot) => {
            const items = snapshot.docs.map((d) => {
                const data = d.data();
                return {
                    id: d.id,
                    ...data,
                    amount: Number(data.amount || 0),
                    createdAt: toPlainMillis(data.createdAt)
                };
            });
            onData?.(items);
        },
        (error) => {
            onError?.(error);
        }
    );
};

const parseWholeRupees = (value, max = 1000000) => {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) {
        throw new Error('Enter a valid amount greater than ₹0');
    }
    if (!Number.isInteger(num)) {
        throw new Error('Amount must be a whole rupee integer (no decimals)');
    }
    if (num > max) {
        throw new Error(`Amount cannot exceed ₹${max.toLocaleString()}`);
    }
    return num;
};

export const topUp = async (uid, amount, title = 'Wallet Refill (Demo Payment)') => {
    if (!uid) {
        throw new Error('Please sign in first');
    }

    const raw = Number(amount);
    if (Number.isFinite(raw) && raw > 10000) {
        throw new Error('Maximum top-up limit is ₹10,000 per transaction');
    }
    const numAmount = parseWholeRupees(amount, 10000);

    await ensureWallet(uid);

    const walletRef = doc(db, WALLETS_COLLECTION, uid);
    const txRef = doc(collection(db, WALLETS_COLLECTION, uid, TRANSACTIONS_SUBCOLLECTION));

    const batch = writeBatch(db);
    batch.update(walletRef, {
        balance: increment(numAmount),
        updatedAt: serverTimestamp(),
        lastTxId: txRef.id
    });
    batch.set(txRef, {
        type: 'credit',
        amount: numAmount,
        title: String(title || 'Wallet Top-up').trim().slice(0, 100),
        category: 'topup',
        status: 'Success',
        createdAt: serverTimestamp()
    });

    await batch.commit();
    return txRef.id;
};

export const spend = async (uid, amount, title = 'Service Payment', category = 'market', extra = {}) => {
    if (!uid) {
        throw new Error('Please sign in first');
    }

    const numAmount = parseWholeRupees(amount, 1000000);

    const walletRef = doc(db, WALLETS_COLLECTION, uid);
    const txRef = doc(collection(db, WALLETS_COLLECTION, uid, TRANSACTIONS_SUBCOLLECTION));

    await runTransaction(db, async (tx) => {
        const walletSnap = await tx.get(walletRef);
        if (!walletSnap.exists()) {
            throw new Error('INSUFFICIENT_BALANCE');
        }

        const currentBalance = Number(walletSnap.data().balance || 0);
        if (currentBalance < numAmount) {
            throw new Error('INSUFFICIENT_BALANCE');
        }

        tx.update(walletRef, {
            balance: currentBalance - numAmount,
            updatedAt: serverTimestamp(),
            lastTxId: txRef.id
        });

        const txData = {
            type: 'debit',
            amount: numAmount,
            title: String(title || 'Service Payment').trim().slice(0, 100),
            category: String(category || 'market'),
            status: 'Success',
            createdAt: serverTimestamp()
        };

        if (extra.bookingId) txData.bookingId = String(extra.bookingId);
        if (extra.counterpartyId) txData.counterpartyId = String(extra.counterpartyId);

        tx.set(txRef, txData);
    });

    return txRef.id;
};

export const payout = async (uid, amount, title = 'Bank Payout') => (
    spend(uid, amount, title, 'payout')
);

/**
 * Atomically debits the farmer's wallet, credits the provider's wallet with increment(amount),
 * writes matching rental_<bookingId> transaction records on both wallets, and completes the booking
 * for the exact booking.amount stored in Firestore. Does NOT read the provider's wallet.
 */
export const payRental = async ({ farmerId, providerId, bookingId, title }) => {
    if (!farmerId || !providerId || !bookingId) {
        throw new Error('Missing booking payment details');
    }

    const txId = `rental_${bookingId}`;
    const farmerWalletRef = doc(db, WALLETS_COLLECTION, farmerId);
    const providerWalletRef = doc(db, WALLETS_COLLECTION, providerId);
    const bookingRef = doc(db, BOOKINGS_COLLECTION, bookingId);
    const farmerTxRef = doc(db, WALLETS_COLLECTION, farmerId, TRANSACTIONS_SUBCOLLECTION, txId);
    const providerTxRef = doc(db, WALLETS_COLLECTION, providerId, TRANSACTIONS_SUBCOLLECTION, txId);

    try {
        await runTransaction(db, async (tx) => {
            const farmerWalletSnap = await tx.get(farmerWalletRef);
            const bookingSnap = await tx.get(bookingRef);

            if (!bookingSnap.exists()) {
                throw new Error('Booking not found');
            }

            const bookingData = bookingSnap.data();
            if (bookingData.farmerId !== farmerId || bookingData.providerId !== providerId) {
                throw new Error('Booking participants do not match');
            }
            if (bookingData.status === 'COMPLETED' && bookingData.paymentStatus === 'Paid' && bookingData.paymentMode === 'wallet') {
                throw new Error('Booking payment has already been completed');
            }
            if (bookingData.status !== 'WORK FINISHED') {
                throw new Error('Provider must mark work finished before completing payment');
            }
            if (bookingData.paymentMode !== 'wallet') {
                throw new Error('This booking is not configured for Wallet payment');
            }

            const exactAmount = Number(bookingData.amount);
            if (!Number.isInteger(exactAmount) || exactAmount <= 0 || exactAmount > 1000000) {
                throw new Error('Booking amount must be a valid whole rupee amount');
            }

            const farmerBalance = farmerWalletSnap.exists() ? Number(farmerWalletSnap.data().balance || 0) : 0;
            if (!farmerWalletSnap.exists() || farmerBalance < exactAmount) {
                throw new Error('INSUFFICIENT_BALANCE');
            }

            const baseTitle = String(title || '').trim() || `Tractor Rental: ${bookingData.equipmentName || 'Service'}`.trim();

            tx.update(farmerWalletRef, {
                balance: farmerBalance - exactAmount,
                updatedAt: serverTimestamp(),
                lastTxId: txId
            });

            tx.set(farmerTxRef, {
                type: 'debit',
                amount: exactAmount,
                title: baseTitle.slice(0, 100),
                category: 'rental',
                status: 'Success',
                bookingId,
                counterpartyId: providerId,
                createdAt: serverTimestamp()
            });

            tx.update(providerWalletRef, {
                balance: increment(exactAmount),
                updatedAt: serverTimestamp(),
                lastTxId: txId
            });

            tx.set(providerTxRef, {
                type: 'credit',
                amount: exactAmount,
                title: baseTitle.slice(0, 100),
                category: 'rental',
                status: 'Success',
                bookingId,
                counterpartyId: farmerId,
                createdAt: serverTimestamp()
            });

            tx.update(bookingRef, {
                status: 'COMPLETED',
                paymentStatus: 'Paid',
                updatedAt: serverTimestamp()
            });

            createNotificationInBatch(tx, {
                userId: providerId,
                role: 'provider',
                title: `Payment Received: ₹${exactAmount}`,
                message: `Rental payment received for ${bookingData.equipmentName || 'Equipment'} (${bookingData.farmerName || 'Farmer'}).`,
                type: 'success',
                link: '/wallet',
                bookingId
            });
        });
    } catch (error) {
        if (error?.code === 'not-found' || (typeof error?.message === 'string' && error.message.includes('No document to update'))) {
            throw new Error('PROVIDER_WALLET_MISSING');
        }
        throw error;
    }

    return txId;
};

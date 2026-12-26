import {
    collection,
    doc,
    getDoc,
    updateDoc,
    query,
    where,
    onSnapshot,
    serverTimestamp,
    writeBatch
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { createNotificationInBatch } from './notificationService';

const BOOKINGS_COLLECTION = 'bookings';

export const BOOKING_STATUS_LABELS = {
    PENDING: 'Pending',
    ACCEPTED: 'Accepted',
    'IN PROGRESS': 'In Progress',
    'WORK FINISHED': 'Work Finished',
    COMPLETED: 'Completed',
    REJECTED: 'Rejected'
};

const PAYMENT_STATUS_BY_MODE = {
    wallet: 'Pay via Wallet',
    cash: 'Pay on Delivery',
    credit: 'Credit / Pay Later'
};

/**
 * Normalizes any legacy or mixed-case booking status into canonical uppercase values.
 */
export const normalizeBookingStatus = (status) => {
    if (typeof status !== 'string') return 'PENDING';
    const upper = status.trim().toUpperCase().replace(/_/g, ' ');
    if (Object.prototype.hasOwnProperty.call(BOOKING_STATUS_LABELS, upper)) {
        return upper;
    }
    return 'PENDING';
};

export const getBookingStatusLabel = (status) => {
    const normalized = normalizeBookingStatus(status);
    return BOOKING_STATUS_LABELS[normalized] || 'Pending';
};

const toPlainMillis = (value) => {
    if (value === null || value === undefined) return Date.now();
    if (typeof value.toMillis === 'function') return value.toMillis();
    if (typeof value.seconds === 'number') return value.seconds * 1000;
    if (typeof value === 'number') return value;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? Date.now() : parsed;
};

const normalizeBookingDoc = (snapshotDoc) => {
    const data = snapshotDoc.data();
    const createdAt = toPlainMillis(data.createdAt);
    const updatedAt = toPlainMillis(data.updatedAt);
    return {
        id: snapshotDoc.id,
        ...data,
        status: normalizeBookingStatus(data.status),
        createdAt,
        updatedAt
    };
};

const sortByCreatedDesc = (items) => (
    [...items].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
);

export const createBooking = async (farmer, machine, details = {}) => {
    if (!farmer?.id) {
        throw new Error('Please sign in to create a booking');
    }
    const providerId = machine?.providerId || machine?.ownerId;
    if (!providerId || !machine?.id) {
        throw new Error('Selected equipment details are incomplete');
    }
    if (providerId === farmer.id) {
        throw new Error('You cannot book your own equipment');
    }

    const rawUnit = machine?.priceUnit || 'per hour';
    if (String(rawUnit).trim().toLowerCase() !== 'per hour') {
        throw new Error(`Only per-hour equipment can be booked right now (${rawUnit})`);
    }

    const amount = Number(details.amount);
    if (!Number.isInteger(amount) || amount <= 0 || amount > 1000000) {
        throw new Error('Booking amount must be a whole rupee integer between ₹1 and ₹10,00,000');
    }

    const hours = Number(details.hours);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 240) {
        throw new Error('Booking duration must be between 0.1 and 240 hours');
    }

    const rawRate = Number(machine?.price ?? machine?.pricePerHour);
    const expectedRate = Number.isFinite(rawRate) && rawRate > 0 ? Math.round(rawRate) : 0;
    const expectedAmount = Math.max(1, Math.round(expectedRate * hours));
    if (expectedRate <= 0 || amount !== expectedAmount) {
        throw new Error('Booking amount must match the full hourly rate and duration');
    }

    const bookingRef = doc(collection(db, BOOKINGS_COLLECTION));
    const nowMs = Date.now();

    const payload = {
        farmerId: farmer.id,
        farmerName: String(farmer.name || 'Farmer').trim().slice(0, 100),
        farmerPhone: String(farmer.phone || '').trim().slice(0, 20),
        providerId,
        providerName: String(machine.providerName || machine.ownerName || 'Provider').trim().slice(0, 100),
        equipmentId: machine.id,
        equipmentName: String(details.equipmentName || 'Tractor').trim().slice(0, 100),
        category: String(details.category || 'Land Prep').trim().slice(0, 60),
        amount,
        hours,
        location: String(details.location || 'Kothrud, Pune').trim().slice(0, 200),
        plotNo: String(details.plotNo || 'Plot #1').trim().slice(0, 60),
        status: 'PENDING',
        paymentStatus: 'Pending',
        paymentMode: null,
        notes: String(details.notes || '').trim().slice(0, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    };

    const batch = writeBatch(db);
    batch.set(bookingRef, payload);
    createNotificationInBatch(batch, {
        userId: providerId,
        role: 'provider',
        title: 'New Booking Request',
        message: `${payload.farmerName} requested ${payload.equipmentName} (${payload.location}).`,
        type: 'warning',
        link: '/provider-hub',
        bookingId: bookingRef.id
    });
    await batch.commit();

    return {
        ...payload,
        id: bookingRef.id,
        createdAt: nowMs,
        updatedAt: nowMs
    };
};

export const subscribeProviderBookings = (uid, onData, onError) => {
    if (!uid) {
        onData?.([]);
        return () => {};
    }

    const q = query(
        collection(db, BOOKINGS_COLLECTION),
        where('providerId', '==', uid)
    );

    return onSnapshot(
        q,
        (snapshot) => {
            const items = sortByCreatedDesc(snapshot.docs.map(normalizeBookingDoc));
            onData?.(items);
        },
        (error) => {
            onError?.(error);
        }
    );
};

export const subscribeFarmerBookings = (uid, onData, onError) => {
    if (!uid) {
        onData?.([]);
        return () => {};
    }

    const q = query(
        collection(db, BOOKINGS_COLLECTION),
        where('farmerId', '==', uid)
    );

    return onSnapshot(
        q,
        (snapshot) => {
            const items = sortByCreatedDesc(snapshot.docs.map(normalizeBookingDoc));
            onData?.(items);
        },
        (error) => {
            onError?.(error);
        }
    );
};

export const subscribeBooking = (id, onData, onError) => {
    if (!id) {
        onData?.(null);
        return () => {};
    }

    const docRef = doc(db, BOOKINGS_COLLECTION, id);
    return onSnapshot(
        docRef,
        (snapshot) => {
            if (!snapshot.exists()) {
                onData?.(null);
                return;
            }
            onData?.(normalizeBookingDoc(snapshot));
        },
        (error) => {
            onError?.(error);
        }
    );
};

const buildStatusNotification = (normalizedStatus, bookingData, bookingId) => {
    if (!bookingData) return null;
    const callerUid = auth.currentUser?.uid;
    const isProviderCaller = callerUid === bookingData.providerId;
    const recipientId = isProviderCaller ? bookingData.farmerId : bookingData.providerId;
    if (!recipientId || recipientId === callerUid) return null;

    const role = isProviderCaller ? 'farmer' : 'provider';
    const link = isProviderCaller ? '/tractors' : '/provider-hub';
    const eqName = bookingData.equipmentName || 'Tractor';

    const templates = {
        ACCEPTED: {
            title: 'Booking Accepted',
            message: `Your booking request for ${eqName} has been accepted by ${bookingData.providerName || 'the provider'}.`,
            type: 'success'
        },
        REJECTED: {
            title: 'Booking Rejected',
            message: `Your booking request for ${eqName} was rejected by the provider.`,
            type: 'error'
        },
        'IN PROGRESS': {
            title: 'Service Started',
            message: `Tractor service has started for ${eqName}.`,
            type: 'info'
        },
        'WORK FINISHED': {
            title: 'Work Finished — Please Confirm',
            message: `Provider marked work finished for ${eqName}. Please review and confirm completion.`,
            type: 'warning'
        },
        COMPLETED: {
            title: 'Service Completed',
            message: `Tractor service successfully completed for ${eqName}.`,
            type: 'success'
        }
    };

    const tpl = templates[normalizedStatus];
    if (!tpl) return null;

    return {
        userId: recipientId,
        role,
        title: tpl.title,
        message: tpl.message,
        type: tpl.type,
        link,
        bookingId
    };
};

export const updateBookingStatus = async (id, status) => {
    if (!id) throw new Error('Booking ID is required');
    const normalized = normalizeBookingStatus(status);
    const bookingRef = doc(db, BOOKINGS_COLLECTION, id);
    const bookingSnap = await getDoc(bookingRef);
    if (!bookingSnap.exists()) {
        throw new Error('Booking not found');
    }

    const batch = writeBatch(db);
    batch.update(bookingRef, {
        status: normalized,
        updatedAt: serverTimestamp()
    });
    const notifData = buildStatusNotification(normalized, bookingSnap.data(), id);
    if (notifData) {
        createNotificationInBatch(batch, notifData);
    }
    await batch.commit();
};

export const updateBookingPayment = async (id, fields = {}) => {
    if (!id) throw new Error('Booking ID is required');
    const mode = fields.paymentMode;
    if (!Object.prototype.hasOwnProperty.call(PAYMENT_STATUS_BY_MODE, mode)) {
        throw new Error('Invalid payment mode selected');
    }
    const expectedStatus = PAYMENT_STATUS_BY_MODE[mode];
    if (fields.paymentStatus !== undefined && fields.paymentStatus !== expectedStatus) {
        throw new Error('Payment status does not match selected payment mode');
    }
    await updateDoc(doc(db, BOOKINGS_COLLECTION, id), {
        paymentMode: mode,
        paymentStatus: expectedStatus,
        updatedAt: serverTimestamp()
    });
};

export const completeBooking = async (id) => {
    if (!id) throw new Error('Booking ID is required');

    const bookingRef = doc(db, BOOKINGS_COLLECTION, id);
    const bookingSnap = await getDoc(bookingRef);
    if (!bookingSnap.exists()) {
        throw new Error('Booking not found');
    }
    const bookingData = bookingSnap.data();
    const currentStatus = normalizeBookingStatus(bookingData.status);
    if (currentStatus === 'COMPLETED') {
        throw new Error('Booking is already completed');
    }
    if (currentStatus !== 'WORK FINISHED') {
        throw new Error('Provider must mark work finished before confirming completion');
    }
    if (bookingData.paymentMode === 'wallet') {
        throw new Error('Wallet bookings must be completed through wallet payment');
    }
    if (bookingData.paymentMode !== 'cash' && bookingData.paymentMode !== 'credit') {
        throw new Error('Booking payment mode is missing or invalid');
    }
    const paymentStatus = PAYMENT_STATUS_BY_MODE[bookingData.paymentMode];

    const batch = writeBatch(db);
    batch.update(bookingRef, {
        status: 'COMPLETED',
        paymentStatus,
        updatedAt: serverTimestamp()
    });
    const notifData = buildStatusNotification('COMPLETED', bookingData, id);
    if (notifData) {
        createNotificationInBatch(batch, notifData);
    }
    await batch.commit();
};

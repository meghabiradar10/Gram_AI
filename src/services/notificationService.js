import {
    collection,
    doc,
    getDocs,
    updateDoc,
    query,
    where,
    limit,
    onSnapshot,
    serverTimestamp,
    writeBatch
} from 'firebase/firestore';
import { db } from '../firebase';

const NOTIFICATIONS_COLLECTION = 'notifications';
const ALLOWED_TYPES = ['info', 'success', 'warning', 'error'];
const ALLOWED_ROLES = ['farmer', 'provider', 'admin'];

const toPlainMillis = (value) => {
    if (value === null || value === undefined) return 0;
    if (typeof value.toMillis === 'function') return value.toMillis();
    if (typeof value.toDate === 'function') return value.toDate().getTime();
    if (typeof value.seconds === 'number') return value.seconds * 1000;
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
};

const normalizeNotificationDoc = (snapshotDoc) => {
    const data = snapshotDoc.data();
    const createdAt = toPlainMillis(data.createdAt);
    return {
        id: snapshotDoc.id,
        ...data,
        createdAt: createdAt || (snapshotDoc.metadata?.hasPendingWrites ? Date.now() : 0)
    };
};

export const buildNotificationPayload = ({
    userId,
    role = 'farmer',
    title,
    message,
    type = 'info',
    link = '/',
    bookingId
}) => {
    const safeRole = ALLOWED_ROLES.includes(role) ? role : 'farmer';
    const safeType = ALLOWED_TYPES.includes(type) ? type : 'info';

    const payload = {
        userId: String(userId || '').trim().slice(0, 128),
        role: safeRole,
        title: String(title || 'Notification').trim().slice(0, 120),
        message: String(message || '').trim().slice(0, 500),
        type: safeType,
        read: false,
        link: String(link || '/').trim().slice(0, 100),
        createdAt: serverTimestamp()
    };

    if (bookingId) {
        payload.bookingId = String(bookingId).trim().slice(0, 128);
    }

    return payload;
};

/**
 * Adds a notification creation write to an existing writeBatch or runTransaction.
 */
export const createNotificationInBatch = (batchOrTx, data) => {
    if (!data?.userId) return null;
    const notifRef = doc(collection(db, NOTIFICATIONS_COLLECTION));
    batchOrTx.set(notifRef, buildNotificationPayload(data));
    return notifRef.id;
};

export const subscribeNotifications = (uid, onData, onError) => {
    if (!uid) {
        onData?.([]);
        return () => {};
    }

    // Index-safe query (no composite index configured in firebase.json): limit 100 and sort client-side.
    const q = query(
        collection(db, NOTIFICATIONS_COLLECTION),
        where('userId', '==', uid),
        limit(100)
    );

    return onSnapshot(
        q,
        (snapshot) => {
            const items = snapshot.docs
                .map(normalizeNotificationDoc)
                .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            onData?.(items);
        },
        (error) => {
            onError?.(error);
        }
    );
};

export const markNotificationAsRead = async (id) => {
    if (!id) return;
    await updateDoc(doc(db, NOTIFICATIONS_COLLECTION, id), {
        read: true
    });
};

export const clearAllNotifications = async (uid) => {
    if (!uid) return;
    const q = query(
        collection(db, NOTIFICATIONS_COLLECTION),
        where('userId', '==', uid),
        limit(400)
    );
    const snapshot = await getDocs(q);
    if (snapshot.empty) return;

    const batch = writeBatch(db);
    for (const snapDoc of snapshot.docs) {
        batch.delete(snapDoc.ref);
    }
    await batch.commit();
};

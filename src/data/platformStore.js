// Centralized Data Store for GramAI Platform
// Provides role-based data isolation, persistence via localStorage, and seed data.

const STORAGE_KEYS = {
    NOTIFICATIONS: 'gramai_notifications_v2',
};

// Initial Seed Notifications
const SEED_NOTIFICATIONS = [
    // Provider A Notifications
    {
        id: 'notif_p1_1',
        userId: 'provider_1',
        role: 'provider',
        title: 'New Booking Request',
        message: 'Suresh More requested Rotavator (7ft Heavy Duty) for 2 hours in Bavdhan Ghat.',
        time: '2026-03-24T14:02:00.000Z',
        read: false,
        type: 'warning',
        link: '/provider-hub',
        bookingId: 'book_p1_102',
    },
    {
        id: 'notif_p1_2',
        userId: 'provider_1',
        role: 'provider',
        title: 'Payment Received: ₹3,600',
        message: 'Rental charge for Laser Land Leveller credited to your wallet from Anil Shinde.',
        time: '2026-03-25T11:05:00.000Z',
        read: false,
        type: 'success',
        link: '/wallet',
        bookingId: 'book_p1_103',
    },
    {
        id: 'notif_p1_3',
        userId: 'provider_1',
        role: 'provider',
        title: 'Service Completed & Signed',
        message: 'Rajesh Farmer marked Mahindra Yuvo 575 DI service as Completed in Kothrud.',
        time: '2026-03-22T12:00:00.000Z',
        read: true,
        type: 'info',
        link: '/provider-hub',
        bookingId: 'book_p1_101',
    },
    // Provider B Notifications
    {
        id: 'notif_p2_1',
        userId: 'provider_2',
        role: 'provider',
        title: 'Payment Received: ₹4,400',
        message: 'Payment received for Kartar 4000 Combine Harvester from Snehal Pawar.',
        time: '2026-03-21T10:05:00.000Z',
        read: true,
        type: 'success',
        link: '/wallet',
        bookingId: 'book_p2_201',
    },
    // Farmer Notifications
    {
        id: 'notif_f1_1',
        userId: 'farmer_1',
        role: 'farmer',
        title: 'Booking Confirmed',
        message: 'Your tractor booking for Mahindra Yuvo 575 DI has been accepted by Raju Patil.',
        time: '2026-03-22T09:32:00.000Z',
        read: true,
        type: 'success',
        link: '/tractors',
        bookingId: 'book_p1_101',
    },
    {
        id: 'notif_f1_2',
        userId: 'farmer_1',
        role: 'farmer',
        title: 'Wallet Refill Success',
        message: '₹5,000 has been added to your GramAI wallet via Razorpay.',
        time: '2026-03-15T14:31:00.000Z',
        read: true,
        type: 'info',
        link: '/wallet',
    }
];

// Helper: safe JSON parse
function getFromStorage(key, fallback) {
    try {
        const item = localStorage.getItem(key);
        if (!item) return fallback;
        return JSON.parse(item);
    } catch (e) {
        console.error(`Error loading ${key} from localStorage:`, e);
        return fallback;
    }
}

function setToStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        console.error(`Error saving ${key} to localStorage:`, e);
    }
}

/* ─────────────────────────────────────────────────────────────
   NOTIFICATION OPERATIONS
───────────────────────────────────────────────────────────── */

export function getAllNotifications() {
    return getFromStorage(STORAGE_KEYS.NOTIFICATIONS, SEED_NOTIFICATIONS);
}

export function getNotificationsForUser(user) {
    if (!user) return [];
    const list = getAllNotifications();
    return list.filter(n => {
        // User-specific or role-wide notification for their role
        if (n.userId && n.userId === user.id) return true;
        if (!n.userId && n.role && n.role === user.role) return true;
        return false;
    });
}

export function addNotification(notif) {
    const list = getAllNotifications();
    const newNotif = {
        id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        time: new Date().toISOString(),
        read: false,
        type: 'info',
        ...notif,
    };
    const updated = [newNotif, ...list];
    setToStorage(STORAGE_KEYS.NOTIFICATIONS, updated);
    return newNotif;
}

export function clearNotificationsForUser(user) {
    if (!user) return [];
    const list = getAllNotifications();
    const updated = list.filter(n => {
        if (n.userId && n.userId === user.id) return false;
        if (!n.userId && n.role && n.role === user.role) return false;
        return true;
    });
    setToStorage(STORAGE_KEYS.NOTIFICATIONS, updated);
    return updated;
}

export function markNotificationAsRead(id) {
    const list = getAllNotifications();
    const updated = list.map(n => n.id === id ? { ...n, read: true } : n);
    setToStorage(STORAGE_KEYS.NOTIFICATIONS, updated);
    return updated;
}

import {
    collection,
    doc,
    addDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    onSnapshot,
    serverTimestamp,
    writeBatch
} from 'firebase/firestore';
import { db } from '../firebase';

const EQUIPMENTS_COLLECTION = 'equipments';

export const EQUIPMENT_PLACEHOLDER_IMG = '/assets/equipment/placeholder.svg';

export const PRESET_IMAGES = [
    { label: 'Mahindra Tractor', url: '/assets/equipment/tractor.svg' },
    { label: 'Auto Seed Drill', url: '/assets/equipment/seed-drill.svg' },
    { label: 'Combine Harvester', url: '/assets/equipment/harvester.svg' },
    { label: 'Field Leveller', url: '/assets/equipment/leveller.svg' },
];

/**
 * Computes average of valid numeric equipment ratings to 1 decimal place.
 * Returns '0.0' when there are no machines or no numeric ratings.
 */
export const calculateAverageRating = (equipments) => {
    if (!Array.isArray(equipments) || equipments.length === 0) return '0.0';
    let sum = 0;
    let count = 0;
    for (const item of equipments) {
        const raw = item?.rating;
        if (raw === null || raw === undefined || raw === '' || typeof raw === 'boolean') continue;
        const numeric = Number(raw);
        if (Number.isFinite(numeric)) {
            sum += numeric;
            count += 1;
        }
    }
    if (count === 0) return '0.0';
    return (sum / count).toFixed(1);
};

const EDITABLE_FIELDS = [
    'name',
    'category',
    'hp',
    'pricePerHour',
    'priceUnit',
    'availability',
    'status',
    'location',
    'coordinates',
    'rating',
    'reviewsCount',
    'description',
    'img',
    'ownerName',
    'ownerPhone'
];

const toPlainMillis = (value) => {
    if (value === null || value === undefined) return Date.now();
    if (typeof value.toMillis === 'function') return value.toMillis();
    if (typeof value.seconds === 'number') return value.seconds * 1000;
    if (typeof value === 'number') return value;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? Date.now() : parsed;
};

const normalizeDoc = (snapshotDoc) => {
    const data = snapshotDoc.data();
    return {
        id: snapshotDoc.id,
        ...data,
        createdAt: toPlainMillis(data.createdAt)
    };
};

const sortByCreatedDesc = (items) => (
    [...items].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
);

/**
 * Maps provider equipment categories into TractorBooking groups ('prep' | 'sowing' | 'harvest').
 * Unknown categories fall back to 'prep' so no machine disappears from the list.
 */
export const mapEquipmentCategoryToGroup = (category) => {
    const normalized = typeof category === 'string' ? category.trim().toLowerCase() : '';
    if (normalized === 'harvester') return 'harvest';
    if (normalized === 'seed drill' || normalized === 'sprayer') return 'sowing';
    if (
        normalized === 'tractor' ||
        normalized === 'rotavator' ||
        normalized === 'plough' ||
        normalized === 'leveller'
    ) {
        return 'prep';
    }
    return 'prep';
};

export const subscribeProviderEquipments = (uid, onData, onError) => {
    if (!uid) {
        onData?.([]);
        return () => {};
    }

    const q = query(
        collection(db, EQUIPMENTS_COLLECTION),
        where('ownerId', '==', uid)
    );

    return onSnapshot(
        q,
        (snapshot) => {
            const items = sortByCreatedDesc(snapshot.docs.map(normalizeDoc));
            onData?.(items);
        },
        (error) => {
            onError?.(error);
        }
    );
};

export const subscribeAvailableEquipments = (onData, onError) => {
    const q = query(
        collection(db, EQUIPMENTS_COLLECTION),
        where('availability', '==', true)
    );

    return onSnapshot(
        q,
        (snapshot) => {
            const items = sortByCreatedDesc(snapshot.docs.map(normalizeDoc));
            onData?.(items);
        },
        (error) => {
            onError?.(error);
        }
    );
};

const buildEquipmentPayload = (owner, data) => {
    const isAvailable = data.availability !== false;
    return {
        name: String(data.name || '').trim().slice(0, 100),
        category: String(data.category || 'Tractor'),
        hp: String(data.hp || '45 HP'),
        pricePerHour: Number(data.pricePerHour),
        priceUnit: String(data.priceUnit || 'per hour'),
        ownerId: owner.id,
        ownerName: String(owner.name || 'Provider'),
        ownerPhone: String(owner.phone || ''),
        availability: isAvailable,
        status: isAvailable ? 'Ready' : 'Maintenance',
        location: String(data.location || 'Kothrud, Pune'),
        coordinates: data.coordinates || { lat: 18.5074, lng: 73.8077 },
        rating: typeof data.rating === 'number' ? data.rating : 4.8,
        reviewsCount: typeof data.reviewsCount === 'number' ? data.reviewsCount : 0,
        description: String(data.description || '').trim().slice(0, 500),
        img: String(data.img || EQUIPMENT_PLACEHOLDER_IMG),
        createdAt: serverTimestamp()
    };
};

export const addEquipment = async (owner, data) => {
    if (!owner?.id) {
        throw new Error('Provider account required to add equipment');
    }

    const payload = buildEquipmentPayload(owner, data);
    const docRef = await addDoc(collection(db, EQUIPMENTS_COLLECTION), payload);
    return {
        id: docRef.id,
        ...payload,
        createdAt: Date.now()
    };
};

export const updateEquipment = async (id, updates) => {
    const cleanUpdates = {};
    for (const key of EDITABLE_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(updates, key) && updates[key] !== undefined) {
            cleanUpdates[key] = updates[key];
        }
    }

    if (typeof cleanUpdates.name === 'string') {
        cleanUpdates.name = cleanUpdates.name.trim().slice(0, 100);
    }
    if (typeof cleanUpdates.description === 'string') {
        cleanUpdates.description = cleanUpdates.description.trim().slice(0, 500);
    }
    if (cleanUpdates.pricePerHour !== undefined) {
        cleanUpdates.pricePerHour = Number(cleanUpdates.pricePerHour);
    }
    if (typeof cleanUpdates.availability === 'boolean' && !cleanUpdates.status) {
        cleanUpdates.status = cleanUpdates.availability ? 'Ready' : 'Maintenance';
    }

    await updateDoc(doc(db, EQUIPMENTS_COLLECTION, id), cleanUpdates);
};

export const toggleEquipmentAvailability = async (id, currentAvailability) => {
    const nextAvailability = !currentAvailability;
    await updateDoc(doc(db, EQUIPMENTS_COLLECTION, id), {
        availability: nextAvailability,
        status: nextAvailability ? 'Ready' : 'Maintenance'
    });
    return nextAvailability;
};

export const deleteEquipment = async (id) => {
    await deleteDoc(doc(db, EQUIPMENTS_COLLECTION, id));
};

export const addSampleFleet = async (owner) => {
    if (!owner?.id) {
        throw new Error('Provider account required to add sample equipment');
    }

    const sampleMachines = [
        {
            name: 'Mahindra Yuvo 575 DI (Sample)',
            category: 'Tractor',
            hp: '45 HP',
            pricePerHour: 750,
            priceUnit: 'per hour',
            location: 'Kothrud, Pune',
            coordinates: { lat: 18.5074, lng: 73.8077 },
            description: 'Sample 45 HP tractor suited for ploughing, rotavator work, and paddy preparation.',
            img: PRESET_IMAGES[0].url
        },
        {
            name: 'Auto Seed Drill (Sample)',
            category: 'Seed Drill',
            hp: '40 HP',
            pricePerHour: 1000,
            priceUnit: 'per hour',
            location: 'Kothrud, Pune',
            coordinates: { lat: 18.5120, lng: 73.8150 },
            description: 'Sample multi-row seed drill for uniform sowing and fertilizer placement.',
            img: PRESET_IMAGES[1].url
        },
        {
            name: 'Combine Harvester (Sample)',
            category: 'Harvester',
            hp: '75 HP',
            pricePerHour: 1800,
            priceUnit: 'per hour',
            location: 'Kothrud, Pune',
            coordinates: { lat: 18.4980, lng: 73.8220 },
            description: 'Sample high-capacity harvester for wheat, paddy, and soybean crops.',
            img: PRESET_IMAGES[2].url
        }
    ];

    const batch = writeBatch(db);
    const colRef = collection(db, EQUIPMENTS_COLLECTION);

    for (const machine of sampleMachines) {
        const docRef = doc(colRef);
        batch.set(docRef, buildEquipmentPayload(owner, {
            ...machine,
            availability: true,
            rating: 4.8,
            reviewsCount: 0
        }));
    }

    await batch.commit();
};

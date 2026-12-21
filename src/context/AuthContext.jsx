import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    deleteUser,
    signOut
} from 'firebase/auth';
import { doc, getDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { ensureWallet } from '../services/walletService';

const AuthContext = createContext();

const getDefaultTier = (role) => {
    if (role === 'admin' || role === 'superadmin') return 'Super Admin';
    if (role === 'provider') return 'Verified Fleet Partner';
    return 'Gold Member';
};

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [authError, setAuthError] = useState(null);
    const registeringRef = useRef(false);

    useEffect(() => {
        let cancelled = false;

        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (!firebaseUser) {
                if (!cancelled) {
                    setUser(null);
                    setLoading(false);
                }
                return;
            }

            if (registeringRef.current) {
                return;
            }

            try {
                const profileSnap = await getDoc(doc(db, 'users', firebaseUser.uid));
                if (cancelled) return;

                if (!profileSnap.exists()) {
                    setAuthError('User profile not found. Please register or contact support.');
                    setUser(null);
                    await signOut(auth);
                    return;
                }

                const profile = profileSnap.data();
                if (!profile?.role) {
                    setAuthError('User profile is missing an assigned role.');
                    setUser(null);
                    await signOut(auth);
                    return;
                }

                try {
                    await ensureWallet(firebaseUser.uid);
                } catch (walletError) {
                    console.error('Failed to ensure wallet on login:', walletError);
                }

                setAuthError(null);
                setUser({
                    id: firebaseUser.uid,
                    email: firebaseUser.email || profile.email || '',
                    name: profile.name || firebaseUser.displayName || 'User',
                    role: profile.role,
                    phone: profile.phone || '',
                    tier: profile.tier || getDefaultTier(profile.role),
                });
            } catch (error) {
                console.error('Failed to load user profile:', error);
                if (!cancelled) {
                    setAuthError('Unable to load your user profile. Please try again.');
                    setUser(null);
                }
                try {
                    await signOut(auth);
                } catch (signOutError) {
                    console.error('Failed to sign out after profile error:', signOutError);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        });

        return () => {
            cancelled = true;
            unsubscribe();
        };
    }, []);

    const login = async (email, password) => {
        setAuthError(null);
        setLoading(true);
        try {
            const credential = await signInWithEmailAndPassword(auth, email, password);
            return credential.user;
        } catch (error) {
            setAuthError(error?.message || 'Login failed. Please check your credentials.');
            setLoading(false);
            throw error;
        }
    };

    const register = async ({ name, email, phone, password, role }) => {
        if (role !== 'farmer' && role !== 'provider') {
            const roleError = new Error('Invalid account role selected.');
            setAuthError(roleError.message);
            throw roleError;
        }

        setAuthError(null);
        setLoading(true);
        registeringRef.current = true;
        let createdAuthUser = null;

        try {
            const credential = await createUserWithEmailAndPassword(auth, email, password);
            createdAuthUser = credential.user;

            const batch = writeBatch(db);
            batch.set(doc(db, 'users', createdAuthUser.uid), {
                name,
                email,
                phone,
                role,
                createdAt: serverTimestamp(),
            });
            batch.set(doc(db, 'wallets', createdAuthUser.uid), {
                balance: 0,
                updatedAt: serverTimestamp(),
            });
            await batch.commit();

            setAuthError(null);
            setUser({
                id: createdAuthUser.uid,
                email: createdAuthUser.email || email,
                name,
                role,
                phone,
                tier: getDefaultTier(role),
            });

            return createdAuthUser;
        } catch (error) {
            if (createdAuthUser) {
                try {
                    await deleteUser(createdAuthUser);
                } catch (deleteError) {
                    console.error('Failed to clean up Auth account after profile error:', deleteError);
                    try {
                        await signOut(auth);
                    } catch (signOutError) {
                        console.error('Failed to sign out after registration error:', signOutError);
                    }
                }
            }
            setAuthError(error?.message || 'Registration failed. Please try again.');
            throw error;
        } finally {
            registeringRef.current = false;
            setLoading(false);
        }
    };

    const logout = async () => {
        setAuthError(null);
        await signOut(auth);
    };

    return (
        <AuthContext.Provider value={{ user, login, register, logout, loading, role: user?.role, authError }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);

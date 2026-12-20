import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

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

    const logout = async () => {
        setAuthError(null);
        await signOut(auth);
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading, role: user?.role, authError }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);

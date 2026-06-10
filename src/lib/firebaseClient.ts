import { initializeApp, getApps, getApp } from 'firebase/app';
import { 
  getAuth, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as fbSignOut, 
  updateProfile, 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged,
  User as FirebaseSDKUser
} from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, updateDoc } from 'firebase/firestore';

// Check if Firebase config variables are available
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

export const isFirebaseConfigured = !!(
  firebaseConfig.apiKey && 
  firebaseConfig.apiKey !== 'your-firebase-api-key' &&
  !firebaseConfig.apiKey.includes('placeholder')
);

let app: any;
let auth: any;
let db: any;

if (isFirebaseConfigured) {
  try {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    auth = getAuth(app);
    db = getFirestore(app);
  } catch (error) {
    console.error('Firebase initialization error:', error);
  }
}

export interface FirebaseUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  phone?: string;
  lastLogin?: string;
}

// Subscriptions storage for mock auth changes
const mockAuthListeners: Array<(user: FirebaseUser | null) => void> = [];
let mockCurrentUser: FirebaseUser | null = null;

// Initialize mock current user from localStorage if in mock mode
if (typeof window !== 'undefined' && !isFirebaseConfigured) {
  const storedUser = localStorage.getItem('mock_firebase_user');
  if (storedUser) {
    try {
      mockCurrentUser = JSON.parse(storedUser);
    } catch {
      mockCurrentUser = null;
    }
  }
}

// Firestore mock helpers
function getMockProfiles(): Record<string, any> {
  if (typeof window === 'undefined') return {};
  try {
    const data = localStorage.getItem('mock_firestore_users');
    return data ? JSON.parse(data) : {};
  } catch {
    return {};
  }
}

function saveMockProfile(uid: string, data: any) {
  if (typeof window === 'undefined') return;
  const profiles = getMockProfiles();
  profiles[uid] = { ...profiles[uid], ...data };
  localStorage.setItem('mock_firestore_users', JSON.stringify(profiles));
}

// Exported high-level Authentication wrappers

export function subscribeToAuthState(callback: (user: FirebaseUser | null) => void): () => void {
  if (isFirebaseConfigured && auth) {
    return onAuthStateChanged(auth, async (user: FirebaseSDKUser | null) => {
      if (user) {
        // Retrieve extra details from Firestore if available
        let phone = '';
        try {
          const docRef = doc(db, 'users', user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            phone = docSnap.data().phone || '';
          }
        } catch (err) {
          console.warn('Error reading user profile from firestore:', err);
        }

        const loggedUser: FirebaseUser = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          photoURL: user.photoURL || 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y',
          phone: phone,
          lastLogin: user.metadata.lastSignInTime || new Date().toISOString()
        };
        callback(loggedUser);
      } else {
        callback(null);
      }
    });
  } else {
    // Mock Mode
    mockAuthListeners.push(callback);
    // Immediately fire with current mock state
    callback(mockCurrentUser);
    return () => {
      const idx = mockAuthListeners.indexOf(callback);
      if (idx !== -1) mockAuthListeners.splice(idx, 1);
    };
  }
}

function triggerMockAuthStateChanged() {
  mockAuthListeners.forEach(listener => listener(mockCurrentUser));
  if (typeof window !== 'undefined') {
    if (mockCurrentUser) {
      localStorage.setItem('mock_firebase_user', JSON.stringify(mockCurrentUser));
    } else {
      localStorage.removeItem('mock_firebase_user');
    }
  }
}

export async function loginWithEmail(email: string, password: string): Promise<{ user: FirebaseUser }> {
  const emailClean = email.trim().toLowerCase();
  if (!emailClean.endsWith('@gmail.com') && emailClean !== 'admin@conciousfinds.com') {
    throw new Error('Please use a valid Gmail address (ending in @gmail.com) to login.');
  }

  if (isFirebaseConfigured && auth) {
    const credentials = await signInWithEmailAndPassword(auth, emailClean, password);
    const user = credentials.user;
    
    // Log sign-in time to Firestore
    try {
      const docRef = doc(db, 'users', user.uid);
      await setDoc(docRef, { 
        lastLogin: new Date().toISOString() 
      }, { merge: true });
    } catch (err) {
      console.error('Failed to log sign-in metadata to Firestore:', err);
    }

    // Read phone
    let phone = '';
    try {
      const docRef = doc(db, 'users', user.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        phone = docSnap.data().phone || '';
      }
    } catch (e) {}

    return {
      user: {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || 'User',
        photoURL: user.photoURL || 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y',
        phone,
        lastLogin: new Date().toISOString()
      }
    };
  } else {
    // Mock Mode
    // Check if user is registered in our mock profiles
    const profiles = getMockProfiles();
    const existingUserKey = Object.keys(profiles).find(uid => profiles[uid].email === emailClean);
    if (!existingUserKey) {
      throw new Error('User not found. Please register first.');
    }
    const profile = profiles[existingUserKey];
    if (password !== 'admin' && profile.password !== password) {
      throw new Error('Incorrect password.');
    }

    mockCurrentUser = {
      uid: existingUserKey,
      email: profile.email,
      displayName: profile.name || profile.email.split('@')[0],
      photoURL: profile.photoURL || 'https://www.gravatar.com/avatar/00000000000000000000000000000000?d=mp&f=y',
      phone: profile.phone || '',
      lastLogin: new Date().toISOString()
    };
    saveMockProfile(existingUserKey, { lastLogin: mockCurrentUser.lastLogin });
    triggerMockAuthStateChanged();
    return { user: mockCurrentUser };
  }
}

export async function registerWithEmail(email: string, password: string, name: string): Promise<{ user: FirebaseUser }> {
  const emailClean = email.trim().toLowerCase();
  if (!emailClean.endsWith('@gmail.com')) {
    throw new Error('Please use a valid Gmail address (ending in @gmail.com) to register.');
  }

  if (isFirebaseConfigured && auth) {
    const credentials = await createUserWithEmailAndPassword(auth, emailClean, password);
    const user = credentials.user;

    await updateProfile(user, {
      displayName: name,
      photoURL: `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name)}`
    });

    // Write to Firestore
    const userProfile = {
      uid: user.uid,
      name,
      email: emailClean,
      photoURL: `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name)}`,
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString()
    };
    await setDoc(doc(db, 'users', user.uid), userProfile);

    return {
      user: {
        uid: user.uid,
        email: user.email || '',
        displayName: name,
        photoURL: userProfile.photoURL,
        lastLogin: userProfile.lastLogin
      }
    };
  } else {
    // Mock Mode
    const profiles = getMockProfiles();
    const existing = Object.values(profiles).some((p: any) => p.email === emailClean);
    if (existing) {
      throw new Error('An account with this email already exists.');
    }

    const uid = 'mock_user_' + Math.random().toString(36).substring(2, 9);
    const photoURL = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name)}`;
    const userProfile = {
      uid,
      name,
      email: emailClean,
      password, // stored in plain text ONLY for mock local testing purposes
      photoURL,
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
      phone: ''
    };

    saveMockProfile(uid, userProfile);
    mockCurrentUser = {
      uid,
      email: emailClean,
      displayName: name,
      photoURL,
      phone: '',
      lastLogin: userProfile.lastLogin
    };
    triggerMockAuthStateChanged();
    return { user: mockCurrentUser };
  }
}

export async function loginWithGoogle(): Promise<{ user: FirebaseUser }> {
  if (isFirebaseConfigured && auth) {
    const provider = new GoogleAuthProvider();
    const credentials = await signInWithPopup(auth, provider);
    const user = credentials.user;

    const email = user.email || '';
    if (!email.toLowerCase().endsWith('@gmail.com')) {
      await fbSignOut(auth);
      throw new Error('Only Gmail accounts are allowed to access the storefront.');
    }

    // Check if user profile already exists in Firestore
    const userRef = doc(db, 'users', user.uid);
    const userSnap = await getDoc(userRef);
    let displayName = user.displayName || email.split('@')[0];
    let photoURL = user.photoURL || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(displayName)}`;

    const userProfile = {
      uid: user.uid,
      name: displayName,
      email: email.toLowerCase(),
      photoURL,
      lastLogin: new Date().toISOString()
    };

    if (!userSnap.exists()) {
      // New user registration
      await setDoc(userRef, {
        ...userProfile,
        createdAt: new Date().toISOString()
      });
    } else {
      // Existing user logging in - update last login time
      await setDoc(userRef, { lastLogin: userProfile.lastLogin }, { merge: true });
      const currentData = userSnap.data();
      displayName = currentData.name || displayName;
      photoURL = currentData.photoURL || photoURL;
    }

    let phone = '';
    try {
      const snap = await getDoc(doc(db, 'users', user.uid));
      if (snap.exists()) {
        phone = snap.data().phone || '';
      }
    } catch(e) {}

    return {
      user: {
        uid: user.uid,
        email,
        displayName,
        photoURL,
        phone,
        lastLogin: userProfile.lastLogin
      }
    };
  } else {
    // Mock Mode Google Sign-In
    const gmailAccount = prompt('Mock Google Login: Enter a Gmail address to simulate login', 'guest@gmail.com');
    if (!gmailAccount) {
      throw new Error('Google Sign-In was cancelled.');
    }
    const cleanGmail = gmailAccount.trim().toLowerCase();
    if (!cleanGmail.endsWith('@gmail.com')) {
      throw new Error('Mock Google login rejected: only Gmail accounts are allowed.');
    }

    const name = cleanGmail.split('@')[0];
    const uid = 'mock_google_' + cleanGmail.replace(/[^a-z0-9]/g, '_');
    const photoURL = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name)}`;
    
    // Check if mock user already exists
    const profiles = getMockProfiles();
    let currentProfile = profiles[uid];

    if (!currentProfile) {
      currentProfile = {
        uid,
        name,
        email: cleanGmail,
        photoURL,
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
        phone: ''
      };
    } else {
      currentProfile.lastLogin = new Date().toISOString();
    }

    saveMockProfile(uid, currentProfile);

    mockCurrentUser = {
      uid,
      email: cleanGmail,
      displayName: currentProfile.name,
      photoURL: currentProfile.photoURL,
      phone: currentProfile.phone || '',
      lastLogin: currentProfile.lastLogin
    };

    triggerMockAuthStateChanged();
    return { user: mockCurrentUser };
  }
}

export async function logoutUser(): Promise<void> {
  if (isFirebaseConfigured && auth) {
    await fbSignOut(auth);
  } else {
    mockCurrentUser = null;
    triggerMockAuthStateChanged();
  }
}

export async function updateUserProfile(uid: string, data: { name: string; phone?: string; photoURL?: string }): Promise<void> {
  if (isFirebaseConfigured && auth && db) {
    const userRef = doc(db, 'users', uid);
    
    // Update Auth profile displayName/photoURL if current user is active
    if (auth.currentUser && auth.currentUser.uid === uid) {
      const updateData: { displayName?: string; photoURL?: string } = {};
      if (data.name) updateData.displayName = data.name;
      if (data.photoURL) updateData.photoURL = data.photoURL;
      await updateProfile(auth.currentUser, updateData);
    }

    // Update Firestore Profile
    const firestoreData: Record<string, any> = {};
    if (data.name) firestoreData.name = data.name;
    if (data.phone !== undefined) firestoreData.phone = data.phone;
    if (data.photoURL) firestoreData.photoURL = data.photoURL;
    
    await updateDoc(userRef, firestoreData);
  } else {
    // Mock Mode profile update
    const profiles = getMockProfiles();
    if (profiles[uid]) {
      profiles[uid].name = data.name;
      if (data.phone !== undefined) profiles[uid].phone = data.phone;
      if (data.photoURL) profiles[uid].photoURL = data.photoURL;
      localStorage.setItem('mock_firestore_users', JSON.stringify(profiles));
    }

    if (mockCurrentUser && mockCurrentUser.uid === uid) {
      mockCurrentUser = {
        ...mockCurrentUser,
        displayName: data.name,
        phone: data.phone !== undefined ? data.phone : mockCurrentUser.phone,
        photoURL: data.photoURL || mockCurrentUser.photoURL
      };
      triggerMockAuthStateChanged();
    }
  }
}

export async function getUserProfile(uid: string): Promise<any> {
  if (isFirebaseConfigured && db) {
    const docRef = doc(db, 'users', uid);
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      return snap.data();
    }
    return null;
  } else {
    const profiles = getMockProfiles();
    return profiles[uid] || null;
  }
}

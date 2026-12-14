const S = (window.__S = window.__S || {});
const ADM = () => (window.CSK && window.CSK.ADMIN) || "admin@example.test";
const U = { uid: "u-admin", get email() { return ADM(); }, displayName: "Teszt Admin", isAnonymous: false, getIdToken: async () => "t" };
const seed = () => { const k = "users/" + ADM(); if (!S[k]) S[k] = { name: "Teszt Admin", role: "bl", admin: true }; };
const ts = () => ({ toMillis: () => Date.now(), toDate: () => new Date(), seconds: Math.floor(Date.now() / 1000) });
export const getApps = () => [], getApp = () => ({}), initializeApp = (c, n) => ({ name: n || "[DEFAULT]" });
export const getAuth = () => ({ currentUser: U }); export class GoogleAuthProvider { setCustomParameters() {} }
export const signInWithPopup = async () => ({ user: U }), signInWithRedirect = async () => {}, getRedirectResult = async () => null, signOut = async () => {}, signInAnonymously = async () => ({ user: U }), updateProfile = async () => {}, setPersistence = async () => {}, browserLocalPersistence = {}, indexedDBLocalPersistence = {};
export const onAuthStateChanged = (a, cb) => { setTimeout(() => cb(U), 20); return () => {}; };
export const getFirestore = () => ({}), initializeFirestore = () => ({}), persistentLocalCache = () => ({}), persistentMultipleTabManager = () => ({}), memoryLocalCache = () => ({});
export const doc = (db, ...p) => { if (p.length === 1 && p[0] && p[0].path) return p[0]; p = p.flatMap(x => typeof x === "string" ? x.split("/") : [x && x.path]); return { path: p.join("/"), id: p[p.length - 1], type: "doc" }; };
export const collection = (db, ...p) => { p = p.flatMap(x => typeof x === "string" ? x.split("/") : [x && x.path]); return { path: p.join("/"), id: p[p.length - 1], type: "col" }; };
export const query = (c) => c, where = () => ({}), orderBy = () => ({}), limit = () => ({}), startAfter = () => ({}), documentId = () => "__id";
export const serverTimestamp = () => ts(), deleteField = () => undefined, increment = n => n, arrayUnion = (...a) => a, arrayRemove = () => [];
export class FieldPath { constructor(...a) { this.a = a; } }
export const Timestamp = { now: ts, fromMillis: m => ({ toMillis: () => m, toDate: () => new Date(m) }), fromDate: d => ({ toMillis: () => +d, toDate: () => d }) };
const snap = (path, d) => ({ id: path.split("/").pop(), ref: { path }, exists: () => d != null, data: () => d == null ? undefined : JSON.parse(JSON.stringify(d)), get: k => d && d[k], metadata: { hasPendingWrites: false, fromCache: false } });
const qsnap = (path) => { seed(); const n = path.split("/").length + 1, docs = Object.keys(S).filter(k => k.startsWith(path + "/") && k.split("/").length === n).map(k => snap(k, S[k])); return { docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f), docChanges: () => [] }; };
export const getDoc = async r => { seed(); return snap(r.path, S[r.path]); }, getDocFromServer = getDoc, getDocs = async c => qsnap(c.path), getDocsFromServer = getDocs;
export const setDoc = async (r, d) => { S[r.path] = Object.assign({}, S[r.path] || {}, d); }, updateDoc = setDoc, deleteDoc = async r => { delete S[r.path]; };
export const addDoc = async (c, d) => { const id = Math.random().toString(36).slice(2); S[c.path + "/" + id] = d; return { id, path: c.path + "/" + id }; };
export const onSnapshot = (r, a, b) => { const cb = typeof a === "function" ? a : b; setTimeout(() => { try { seed(); cb(r.type === "col" ? qsnap(r.path) : snap(r.path, S[r.path])); } catch (e) { console.error(e); } }, 30); return () => {}; };
export const writeBatch = () => { const ops = []; return { set: (r, d) => ops.push(() => setDoc(r, d)), update: (r, d) => ops.push(() => setDoc(r, d)), delete: r => ops.push(() => deleteDoc(r)), commit: async () => { for (const o of ops) await o(); } }; };
export const runTransaction = async (db, fn) => fn({ get: getDoc, set: setDoc, update: setDoc, delete: deleteDoc });
export const getStorage = () => ({}), ref = () => ({}), uploadBytes = async () => ({}), uploadString = async () => ({}), getDownloadURL = async () => "", deleteObject = async () => {}, listAll = async () => ({ items: [] }), uploadBytesResumable = () => ({ on() {} });
export const getFunctions = () => ({}), httpsCallable = () => async () => ({ data: {} }), connectFunctionsEmulator = () => {};
export const enableIndexedDbPersistence = async () => {}, connectFirestoreEmulator = () => {};

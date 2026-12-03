import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getFirestoreDb } from './firebase';

export type FeedbackCategory = 'bug' | 'idea' | 'balance' | 'praise';

export interface FeedbackSubmission {
  category: FeedbackCategory;
  rating: number;
  message: string;
  author: string;
}

const LAST_FEEDBACK_KEY = 'gt25_last_feedback_ms';
const COOLDOWN_MS = 30_000;

function detectDeviceSummary(): string {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const form = isTouch ? (Math.max(w, h) < 920 ? 'Mobile' : 'Tablette') : w >= 1800 ? 'TV/Grand Écran' : 'PC';
  return `${form} • ${w}x${h}`.slice(0, 80);
}

export async function submitUserFeedback(
  input: FeedbackSubmission,
): Promise<{ ok: boolean; error?: string; offline?: boolean }> {
  const cleanMsg = input.message.trim().replace(/\s+/g, ' ').slice(0, 400);
  if (cleanMsg.length < 3) {
    return { ok: false, error: 'Merci d’écrire au moins 3 caractères.' };
  }

  try {
    const last = Number(localStorage.getItem(LAST_FEEDBACK_KEY) || '0');
    if (Date.now() - last < COOLDOWN_MS) {
      return { ok: false, error: 'Merci de patienter quelques secondes avant un nouvel envoi.' };
    }
  } catch {
    // ignore storage error
  }

  const cleanAuthor = (input.author || 'Pilote GT').trim().slice(0, 24) || 'Pilote GT';
  const cleanRating = Math.max(1, Math.min(5, Math.round(input.rating || 5)));
  const device = detectDeviceSummary();

  const db = getFirestoreDb();
  if (!db) {
    return { ok: true, offline: true };
  }

  try {
    await addDoc(collection(db, 'feedbacks'), {
      category: input.category,
      rating: cleanRating,
      message: cleanMsg,
      author: cleanAuthor,
      device,
      createdAt: serverTimestamp(),
    });
    try {
      localStorage.setItem(LAST_FEEDBACK_KEY, String(Date.now()));
    } catch {
      // ignore
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Envoi impossible pour le moment (vérifiez votre connexion).' };
  }
}

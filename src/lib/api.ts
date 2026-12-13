import { auth } from './firebase';

export async function apiJson<T>(url: string, body: unknown): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to run AI analysis.');
  }
  const token = await user.getIdToken();

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof payload?.error === 'string' && payload.error.trim()
        ? payload.error
        : `Request failed with status ${res.status}`
    );
  }
  return payload as T;
}

export async function apiFormData<T>(url: string, formData: FormData): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in to analyze your resume.');
  }
  const token = await user.getIdToken();

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof payload?.error === 'string' && payload.error.trim()
        ? payload.error
        : `Upload failed with status ${res.status}`
    );
  }
  return payload as T;
}

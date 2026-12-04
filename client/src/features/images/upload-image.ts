import { apiFetch } from '../../lib/api';

export async function uploadImageFile(file: File): Promise<{ id: string; url: string }> {
  const formData = new FormData();
  formData.append('file', file);
  return apiFetch<{ id: string; url: string }>('/uploads', {
    method: 'POST',
    body: formData,
  });
}

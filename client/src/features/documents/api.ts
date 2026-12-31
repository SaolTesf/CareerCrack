import { apiClient } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";
import type { DocumentType } from "../../shared/constants";

// one uploaded version of a document
export interface StoredDocument {
  id: number;
  docType: DocumentType;
  name: string;
  version: number;
  fileName: string;
  contentType: string;
  fileSize: number;
  notes: string | null;
  createdAt: string;
}

export interface DocumentDetails {
  name: string | null;
  notes: string | null;
}

export const documentService = {
  list(type?: DocumentType) {
    return apiClient.get<StoredDocument[]>(`/documents${buildQuery({ type })}`);
  },
  upload(formData: FormData) {
    return apiClient.postForm<StoredDocument>("/documents", formData);
  },
  update(id: number, body: DocumentDetails) {
    return apiClient.put<StoredDocument>(`/documents/${id}`, body);
  },
  remove(id: number) {
    return apiClient.delete<void>(`/documents/${id}`);
  },
  download(id: number) {
    return apiClient.getBlob(`/documents/${id}/download`);
  },
};

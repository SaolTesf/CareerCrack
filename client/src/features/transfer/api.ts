import { apiClient, type Page } from "../../api/client";
import { buildQuery } from "../../api/buildQuery";
import type { ImportFormat, ImportStatus } from "../../shared/constants";

export interface ImportJob {
  id: number;
  fileName: string;
  fileFormat: ImportFormat;
  status: ImportStatus;
  totalRows: number;
  importedRows: number;
  failedRows: number;
  errorReport: string | null;
  createdAt: string;
  completedAt: string | null;
}

export const importService = {
  template(format: string) {
    return apiClient.getBlob(
      `/imports/template${buildQuery({ format: format.toLowerCase() })}`,
    );
  },
  upload(formData: FormData) {
    return apiClient.postForm<ImportJob>("/imports", formData);
  },
  list(params: { page: number; size: number }) {
    return apiClient.get<Page<ImportJob>>(`/imports${buildQuery(params)}`);
  },
  getById(id: number) {
    return apiClient.get<ImportJob>(`/imports/${id}`);
  },
  undo(id: number) {
    return apiClient.delete<{ deletedApplications?: number }>(`/imports/${id}`);
  },
};

export const exportService = {
  applications(format: string) {
    return apiClient.getBlob(
      `/export/applications${buildQuery({ format: format.toLowerCase() })}`,
    );
  },
  backup() {
    return apiClient.getBlob("/export/backup");
  },
};

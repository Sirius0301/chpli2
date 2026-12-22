import type {
  ActivityDto,
  ApiErrorBody,
  CreateActivityDto,
  CreateExpenseDto,
  CreateMealDto,
  CreateStayDto,
  CreateTransportDto,
  CreateTripDto,
  CreateTripNoteDto,
  CreateTripPlaceDto,
  ImportBatchDto,
  ExpenseDto,
  MealDto,
  PhotoDto,
  RecentPhotoDto,
  StayDto,
  TransportDto,
  TripDto,
  TripNoteDto,
  TripPlaceDto,
  TripSummaryDto,
  TravelExportFormat,
  TripExchangeRateDto,
  TripExchangeRatesDto,
  UpdateActivityDto,
  UpdateExpenseDto,
  UpdateMealDto,
  UpdatePhotoDto,
  UpdateStayDto,
  UpdateTransportDto,
  UpdateTripDto,
  UpdateTripNoteDto,
  UpdateTripPlaceDto,
} from '@chpli2/shared';
import { authFetchHeaders, handleAuthFailure } from '@chpli2/shared';

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly errorCode: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers: authFetchHeaders({ 'Content-Type': 'application/json' }),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Network request failed');
  }

  if (!response.ok) {
    handleAuthFailure(response.status);
    let errorCode = 'UNKNOWN';
    let message = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as Partial<ApiErrorBody>;
      errorCode = typeof body.errorCode === 'string' ? body.errorCode : errorCode;
      message = typeof body.message === 'string' ? body.message : message;
    } catch {
      /* body was not JSON; keep defaults */
    }
    throw new ApiError(response.status, errorCode, message);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export interface PhotoUploadOptions {
  id?: string;
  uploadBatchId?: string;
  signal?: AbortSignal;
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    handleAuthFailure(response.status);
    let errorCode = 'UNKNOWN';
    let message = `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as Partial<ApiErrorBody>;
      errorCode = typeof body.errorCode === 'string' ? body.errorCode : errorCode;
      message = typeof body.message === 'string' ? body.message : message;
    } catch {
      /* body was not JSON; keep defaults */
    }
    throw new ApiError(response.status, errorCode, message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export const api = {
  listTrips: () => request<TripSummaryDto[]>('/travel/trips'),
  createTrip: (body: CreateTripDto) =>
    request<TripDto>('/travel/trips', { method: 'POST', body: JSON.stringify(body) }),
  getTrip: (id: string) => request<TripDto>(`/travel/trips/${id}`),
  updateTrip: (id: string, body: UpdateTripDto) =>
    request<TripDto>(`/travel/trips/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteTrip: (id: string) => request<void>(`/travel/trips/${id}`, { method: 'DELETE' }),

  createPlace: (tripId: string, body: CreateTripPlaceDto) =>
    request<TripPlaceDto>(`/travel/trips/${tripId}/places`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updatePlace: (id: string, body: UpdateTripPlaceDto) =>
    request<TripPlaceDto>(`/travel/places/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deletePlace: (id: string) =>
    request<void>(`/travel/places/${id}`, { method: 'DELETE' }),

  createTransport: (tripId: string, body: CreateTransportDto) =>
    request<TransportDto>(`/travel/trips/${tripId}/transports`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateTransport: (id: string, body: UpdateTransportDto) =>
    request<TransportDto>(`/travel/transports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteTransport: (id: string) =>
    request<void>(`/travel/transports/${id}`, { method: 'DELETE' }),

  createActivity: (tripId: string, body: CreateActivityDto) =>
    request<ActivityDto>(`/travel/trips/${tripId}/activities`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateActivity: (id: string, body: UpdateActivityDto) =>
    request<ActivityDto>(`/travel/activities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteActivity: (id: string) =>
    request<void>(`/travel/activities/${id}`, { method: 'DELETE' }),

  createMeal: (tripId: string, body: CreateMealDto) =>
    request<MealDto>(`/travel/trips/${tripId}/meals`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateMeal: (id: string, body: UpdateMealDto) =>
    request<MealDto>(`/travel/meals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteMeal: (id: string) =>
    request<void>(`/travel/meals/${id}`, { method: 'DELETE' }),

  createTripNote: (tripId: string, body: CreateTripNoteDto) =>
    request<TripNoteDto>(`/travel/trips/${tripId}/notes`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateTripNote: (id: string, body: UpdateTripNoteDto) =>
    request<TripNoteDto>(`/travel/notes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteTripNote: (id: string) =>
    request<void>(`/travel/notes/${id}`, { method: 'DELETE' }),

  createStay: (tripId: string, body: CreateStayDto) =>
    request<StayDto>(`/travel/trips/${tripId}/stays`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateStay: (id: string, body: UpdateStayDto) =>
    request<StayDto>(`/travel/stays/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteStay: (id: string) =>
    request<void>(`/travel/stays/${id}`, { method: 'DELETE' }),

  createExpense: (tripId: string, body: CreateExpenseDto) =>
    request<ExpenseDto>(`/travel/trips/${tripId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateExpense: (id: string, body: UpdateExpenseDto) =>
    request<ExpenseDto>(`/travel/expenses/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteExpense: (id: string) =>
    request<void>(`/travel/expenses/${id}`, { method: 'DELETE' }),
  listExchangeRates: (tripId: string) =>
    request<TripExchangeRatesDto>(`/travel/trips/${tripId}/exchange-rates`),
  setExchangeRate: (tripId: string, currency: string, rate: number) =>
    request<TripExchangeRateDto>(`/travel/trips/${tripId}/exchange-rates/${currency}`, {
      method: 'PUT',
      body: JSON.stringify({ rate }),
    }),
  clearExchangeRate: (tripId: string, currency: string) =>
    request<void>(`/travel/trips/${tripId}/exchange-rates/${currency}`, {
      method: 'DELETE',
    }),

  listImports: (tripId: string) =>
    request<ImportBatchDto[]>(`/travel/trips/${tripId}/imports`),
  createImport: async (tripId: string, file: File): Promise<ImportBatchDto> => {
    const form = new FormData();
    form.set('file', file);
    let response: Response;
    try {
      response = await fetch(`/api/travel/trips/${tripId}/imports`, {
        method: 'POST',
        headers: authFetchHeaders(),
        body: form,
      });
    } catch {
      throw new ApiError(0, 'NETWORK', 'Network request failed');
    }
    return parseResponse<ImportBatchDto>(response);
  },
  confirmImport: (id: string) =>
    request<ImportBatchDto>(`/travel/imports/${id}/confirm`, { method: 'POST' }),
  undoImport: (id: string) =>
    request<ImportBatchDto>(`/travel/imports/${id}/undo`, { method: 'POST' }),
  exportTrip: async (
    tripId: string,
    options: {
      format: TravelExportFormat;
      includePhotos: boolean;
      hideConfirmations: boolean;
      hidePrices: boolean;
      includeExpenses: boolean;
      language: string;
    },
  ): Promise<{ blob: Blob; fileName: string }> => {
    const query = new URLSearchParams({
      format: options.format,
      includePhotos: String(options.includePhotos),
      hideConfirmations: String(options.hideConfirmations),
      hidePrices: String(options.hidePrices),
      includeExpenses: String(options.includeExpenses),
      language: options.language,
    });
    let response: Response;
    try {
      response = await fetch(`/api/travel/trips/${tripId}/export?${query.toString()}`, {
        headers: authFetchHeaders(),
      });
    } catch {
      throw new ApiError(0, 'NETWORK', 'Network request failed');
    }
    if (!response.ok) {
      handleAuthFailure(response.status);
      throw new ApiError(response.status, 'UNKNOWN', `HTTP ${response.status}`);
    }
    const disposition = response.headers.get('content-disposition') ?? '';
    const match = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    return {
      blob: await response.blob(),
      fileName: decodeURIComponent(match?.[1] ?? 'travel-export'),
    };
  },

  listRecentPhotos: (limit = 8) =>
    request<RecentPhotoDto[]>(`/travel/photos/recent?limit=${limit}`),
  uploadPhoto: async (
    tripId: string,
    file: File,
    options: PhotoUploadOptions = {},
  ): Promise<PhotoDto> => {
    const form = new FormData();
    form.set('id', options.id ?? crypto.randomUUID());
    if (options.uploadBatchId) form.set('uploadBatchId', options.uploadBatchId);
    form.set('file', file);
    let response: Response;
    try {
      response = await fetch(`/api/travel/trips/${tripId}/photos`, {
        method: 'POST',
        headers: authFetchHeaders(),
        body: form,
        signal: options.signal,
      });
    } catch (error) {
      if ((error as Error).name === 'AbortError') throw error;
      throw new ApiError(0, 'NETWORK', 'Network request failed');
    }
    return parseResponse<PhotoDto>(response);
  },
  updatePhoto: (id: string, body: UpdatePhotoDto) =>
    request<PhotoDto>(`/travel/photos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deletePhoto: (id: string) => request<void>(`/travel/photos/${id}`, { method: 'DELETE' }),
  photoUrl: async (id: string): Promise<string> => {
    let response: Response;
    try {
      response = await fetch(`/api/travel/photos/${id}/file`, {
        headers: authFetchHeaders(),
      });
    } catch {
      throw new ApiError(0, 'NETWORK', 'Network request failed');
    }
    if (!response.ok) {
      handleAuthFailure(response.status);
      throw new ApiError(response.status, 'UNKNOWN', `HTTP ${response.status}`);
    }
    return URL.createObjectURL(await response.blob());
  },
};

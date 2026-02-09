export interface ApiResponse<T = undefined> {
  success: boolean;
  data?: T;
  error?: string;
  details?: unknown;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  pageSize: number;
}

export interface SessionInfo {
  playerId: string;
  roomId: string;
  roomCode: string;
  isOwner: boolean;
}

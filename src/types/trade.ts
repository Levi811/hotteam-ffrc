export type TradeStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';

export interface Trade {
  id: string;
  room_id: string;
  proposer_id: string;
  receiver_id: string;
  proposer_team_numbers: number[];
  receiver_team_numbers: number[];
  status: TradeStatus;
  message: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

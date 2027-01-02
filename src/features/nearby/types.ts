/** One side of a laptop to laptop connection. The key proves which side. */
export interface RoomPass { code: string; key: string }
export interface OpenedRoom extends RoomPass { addresses: string[] }
export interface RoomFile { id: string; name: string; size: number; mine: boolean; status: 'offered' | 'starting' | 'moving' | 'done' | 'stopped'; moved: number; perSecond: number }
export interface RoomView { code: string; state: 'waiting' | 'asking' | 'open'; other: string | null; away: boolean; version: number; files: RoomFile[] }

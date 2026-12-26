export interface ConnectionCredentials { address: string; token: string }
export interface ConnectionInfo { status: 'connected'; llm_key_configured: boolean; llm_configured: boolean; request_timeout_seconds: number; today_cost_usd: string }
export interface User { id: number; name: string; email: string }
export interface LoginRequest { email: string; password: string }
export interface RegisterRequest extends LoginRequest { name: string; confirm_password: string }
export interface LoginResponse { access_token: string; token_type: string; expires_in: number; user: User }
export type SettingKey = 'request_timeout_seconds' | 'log_level' | 'daily_briefing_time' | 'max_parallel_jobs' | 'api_port' | 'data_folder';
export interface SettingValue { key: SettingKey; value: string | number; source: 'env' | 'file' | 'default' | 'command'; editable: boolean; needs_restart: boolean; pending_restart: boolean }
export type SettingsUpdate = Partial<{request_timeout_seconds:number;log_level:'debug'|'info'|'warning'|'error';daily_briefing_time:string;max_parallel_jobs:number;api_port:number;data_folder:string}>;
export interface ApiError { code: string; message: string; status?: number; request_id?: string; fields?: {field: string; message: string}[] }

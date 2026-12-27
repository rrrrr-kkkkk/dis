import {z} from 'zod';
import {normalizeBackendAddress} from '../../utils/localAddress';

export const connectionSchema = z.object({address:z.string().refine(value=>{try{normalizeBackendAddress(value);return true;}catch{return false;}},'Enter a local backend address and port.'),token:z.string().min(1,'Enter the local access token.').refine(value=>value===value.trim(),'Remove spaces from the beginning or end of the token.')});

export const connectionInfoSchema = z.object({
  status:z.literal('connected'),
  llm_key_configured:z.boolean(),
  llm_configured:z.boolean(),
  request_timeout_seconds:z.number().int().min(1).max(120),
  today_cost_usd:z.string(),
});

import {z} from 'zod';
import {normalizeBackendAddress} from '../../utils/localAddress';

export const connectionSchema = z.object({address:z.string().refine(value=>{try{normalizeBackendAddress(value);return true;}catch{return false;}},'Enter a local backend address and port.'),token:z.string().min(1,'Enter the local access token.').refine(value=>value===value.trim(),'Remove spaces from the beginning or end of the token.')});

import { z } from 'zod';

const wholeNumber = (min: number, max: number, message: string) => z.string().trim().regex(/^\d+$/,message).transform(Number).pipe(z.number().int().min(min,message).max(max,message));
export const settingsSchema = z.object({
  request_timeout_seconds: wholeNumber(1,120,'Enter a whole number between 1 and 120.').optional(),
  log_level: z.enum(['debug','info','warning','error']).optional(),
  daily_briefing_time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/,'Use a valid 24-hour time (HH:mm).').optional(),
  max_parallel_jobs: wholeNumber(1,16,'Enter a whole number between 1 and 16.').optional(),
  api_port: wholeNumber(1,65535,'Enter a port from 1 to 65535.').optional(),
  data_folder: z.string().trim().min(1,'Enter a data folder.').max(260,'Path is too long.').refine(value=>!['\r','\n','\0'].some(character=>value.includes(character)),'Enter a valid path.').optional(),
});


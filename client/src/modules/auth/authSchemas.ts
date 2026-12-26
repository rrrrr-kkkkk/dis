import {z} from 'zod';

export const loginSchema = z.object({email:z.string().trim().email('Enter a valid email address.'),password:z.string().min(1,'Enter your password.').max(128)});
export const passwordRules = [
  { label: 'At least 12 characters', test: (value:string) => value.length >= 12 },
  { label: 'Uppercase and lowercase letters', test: (value:string) => /[A-Z]/.test(value) && /[a-z]/.test(value) },
  { label: 'At least one number', test: (value:string) => /[0-9]/.test(value) },
  { label: 'At least one special character', test: (value:string) => /[^A-Za-z0-9\s]/.test(value) },
] as const;
const registrationPassword = z.string().superRefine((value, context) => {
  const missing = passwordRules.find(rule => !rule.test(value));
  const message = !value ? 'Enter your password.' : value.length > 128 ? 'Use no more than 128 characters.' : missing ? `${missing.label}.` : undefined;
  if (message) context.addIssue({ code: z.ZodIssueCode.custom, message });
});

export const registerSchema = z.object({name:z.string().trim().min(2,'Enter at least two characters.').max(100),email:z.string().trim().email('Enter a valid email address.'),password:registrationPassword,confirm_password:z.string().min(1,'Confirm your password.').max(128)}).refine(data=>data.password===data.confirm_password,{path:['confirm_password'],message:'Passwords must match.'});

import {describe,expect,it} from 'vitest';
import {normalizeBackendAddress} from '../../src/utils/localAddress';
import {connectionSchema} from '../../src/modules/connection/connectionSchema';
import {registerSchema} from '../../src/modules/auth/authSchemas';

describe('local-only backend addresses',()=>{
  it.each(['https://example.com','http://localhost.example.com:8000','http://127.0.0.1:8000/path','http://127.0.0.1:8000?token=bad','http://user@127.0.0.1:8000','file:///tmp/x','http://127.0.0.1:8000/#x'])('rejects %s',value=>expect(()=>normalizeBackendAddress(value)).toThrow());
  it('normalizes a legitimate local address',()=>expect(normalizeBackendAddress('127.0.0.1:8000')).toBe('http://127.0.0.1:8000'));
  it('rejects trailing spaces in token',()=>expect(connectionSchema.safeParse({address:'127.0.0.1:8000',token:'secret '}).success).toBe(false));
  it('rejects mismatched passwords',()=>expect(registerSchema.safeParse({name:'Test User',email:'test@example.com',password:'example password',confirm_password:'different password'}).success).toBe(false));
});

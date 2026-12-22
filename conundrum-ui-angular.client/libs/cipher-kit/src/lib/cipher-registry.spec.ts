import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { CipherGateway } from './cipher-gateway';
import { CipherRegistry, CipherTypeDescriptor } from './cipher-registry';
import { provideCipherKit } from './provide-cipher-kit';

const types: CipherTypeDescriptor[] = [
  { type: 'One', displayName: 'Cipher One', description: 'The cipher One cipher.', remote: 'cipherOne', reciprocal: true },
  { type: 'Two', displayName: 'Cipher Two', description: 'The cipher Two cipher.', remote: 'cipherTwo', reciprocal: false },
];

describe('cipher-kit', () => {
  let http: HttpTestingController;
  let registry: CipherRegistry;
  const loadRemoteModule = vi.fn();

  beforeEach(() => {
    loadRemoteModule.mockReset();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideCipherKit({ loadRemoteModule })],
    });
    http = TestBed.inject(HttpTestingController);
    registry = TestBed.inject(CipherRegistry);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  const flushTypes = () => http.expectOne('/api/v2/ciphers').flush(types);

  describe('CipherRegistry', () => {
    it('loads the plug-in from the remote the server names', async () => {
      const plugin = { type: 'Two' };
      loadRemoteModule.mockResolvedValue({ plugin });

      const resolved = registry.resolve('Two');
      expect(registry.status('Two')).toBe('loading');
      flushTypes();

      expect(await resolved).toBe(plugin);
      expect(loadRemoteModule).toHaveBeenCalledExactlyOnceWith('cipherTwo', './Plugin');
      expect(registry.status('Two')).toBe('ready');
      expect(registry.plugin('Two')).toBe(plugin);
      expect(registry.displayName('Two')).toBe('Cipher Two');
    });

    it('asks for the type list and each remote only once', async () => {
      loadRemoteModule.mockImplementation(async (remote: string) => ({ plugin: { type: remote === 'cipherOne' ? 'One' : 'Two' } }));

      const all = Promise.all([registry.resolve('One'), registry.resolve('Two'), registry.resolve('One')]);
      flushTypes();
      await all;
      await registry.resolve('One');

      expect(loadRemoteModule).toHaveBeenCalledTimes(2);
    });

    it('gives unsupported for a type the server does not list', async () => {
      const resolved = registry.resolve('Three');
      flushTypes();

      expect(await resolved).toBeNull();
      expect(registry.status('Three')).toBe('unsupported');
      expect(registry.displayName('Three')).toBe('Three');
      expect(loadRemoteModule).not.toHaveBeenCalled();
    });

    it.each([
      ['fails to load', () => Promise.reject(new Error('remote is down'))],
      ['exposes another type', () => Promise.resolve({ plugin: { type: 'Two' } })],
      ['exposes no plug-in', () => Promise.resolve({})],
    ])('gives unsupported when the remote %s, and leaves the others working', async (_, load) => {
      const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      loadRemoteModule.mockImplementation((remote: string) =>
        remote === 'cipherOne' ? load() : Promise.resolve({ plugin: { type: 'Two' } }),
      );

      const both = Promise.all([registry.resolve('One'), registry.resolve('Two')]);
      flushTypes();
      await both;

      expect(registry.status('One')).toBe('unsupported');
      expect(registry.status('Two')).toBe('ready');
      expect(logged).toHaveBeenCalledOnce();
    });

    it('rejects when the type list cannot be loaded, and tries again next time', async () => {
      loadRemoteModule.mockResolvedValue({ plugin: { type: 'One' } });
      const failed = registry.resolve('One');
      http.expectOne('/api/v2/ciphers').flush('boom', { status: 500, statusText: 'Server Error' });
      await expect(failed).rejects.toMatchObject({ status: 500 });
      expect(registry.status('One')).toBe('loading');

      const retried = registry.resolve('One');
      flushTypes();

      expect(await retried).toMatchObject({ type: 'One' });
    });
  });

  describe('HttpCipherGateway', () => {
    it('loads each catalog once', async () => {
      const gateway = TestBed.inject(CipherGateway);

      const first = firstValueFrom(gateway.catalog('One'));
      const second = firstValueFrom(gateway.catalog('One'));
      http.expectOne('/api/v2/ciphers/One/catalog').flush({ parts: 1 });

      expect(await first).toEqual({ parts: 1 });
      expect(await second).toEqual({ parts: 1 });
      expect(await firstValueFrom(gateway.catalog('One'))).toEqual({ parts: 1 });
    });

    it('asks again after a catalog failed to load', async () => {
      const gateway = TestBed.inject(CipherGateway);
      const failed = firstValueFrom(gateway.catalog('One'));
      http.expectOne('/api/v2/ciphers/One/catalog').flush('boom', { status: 500, statusText: 'Server Error' });
      await expect(failed).rejects.toMatchObject({ status: 500 });

      const retried = firstValueFrom(gateway.catalog('One'));
      http.expectOne('/api/v2/ciphers/One/catalog').flush({ parts: 1 });

      expect(await retried).toEqual({ parts: 1 });
    });

    it('passes the keys body and answer through as they are', async () => {
      const answer = firstValueFrom(TestBed.inject(CipherGateway).keys('Two', { input: 'HI', anything: true }));
      const request = http.expectOne('/api/v2/ciphers/Two/keys');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual({ input: 'HI', anything: true });
      request.flush({ steps: [] });

      expect(await answer).toEqual({ steps: [] });
    });
  });
});

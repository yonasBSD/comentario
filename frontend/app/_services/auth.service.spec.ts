import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import type { MockedObject } from 'vitest';
import { AuthService } from './auth.service';
import { ApiGeneralService, Principal } from '../../generated-api';
import { PrincipalService } from './principal.service';
import { provideMockApiGeneralService, provideMockConfiguration, provideMockPrincipalService } from '../_testing/_mocks';

describe('AuthService', () => {

    let service: AuthService;
    let api: MockedObject<ApiGeneralService>;
    let principalSvc: MockedObject<PrincipalService>;
    let principalResponse: Observable<Principal | undefined>;
    let principals: (Principal | undefined)[];

    const principal1: Principal = {
        id: 'one',
    };
    const principal2: Principal = {
        id: 'two',
    };

    beforeEach(() => {
        principals = [];
        TestBed.configureTestingModule({
            providers: [
                provideMockApiGeneralService(),
                provideMockPrincipalService(),
                provideMockConfiguration(),
            ],
        });
        api = TestBed.inject(ApiGeneralService) as MockedObject<any>;
        principalSvc = TestBed.inject(PrincipalService) as MockedObject<any>;
        api.curUserGet.mockImplementation(() => principalResponse as Observable<any>);
        principalSvc.setPrincipal.mockImplementation(p => principals.push(p));
    });

    it('is created', () => {
        principalResponse = of(undefined);
        service = TestBed.inject(AuthService);
        expect(service).toBeTruthy();
    });

    it('fetches principal on creation', () => {
        // Prepare
        principalResponse = of(principal1);

        // Test
        service = TestBed.inject(AuthService);

        // Verify
        expect(principals).has.length(1);
        expect(principals[0]!.id).toBe('one');
    });

    it('emits undefined principal on creation when user not authenticated', () => {
        // Prepare
        principalResponse = of(undefined);

        // Test
        service = TestBed.inject(AuthService);

        // Verify
        expect(principals).has.length(1);
        expect(principals[0]).toBeUndefined();
    });

    it('emits undefined principal on creation on API error', () => {
        // Prepare
        principalResponse = throwError(() => 'ai-ai-ai');

        // Test
        service = TestBed.inject(AuthService);

        // Verify
        expect(principals).has.length(1);
        expect(principals[0]).toBeUndefined();
    });

    it('re-fetches principal on update', () => {
        // Prepare
        principalResponse = of(principal1);

        // Test
        service = TestBed.inject(AuthService);
        principalResponse = of(principal2);
        service.update();

        // Verify
        expect(principals).has.length(2);
        expect(principals[0]!.id).toBe('one');
        expect(principals[1]!.id).toBe('two');
    });

    describe('login()', () => {

        it('returns updated principal after successful login', async () => {
            // Prepare
            vi.useFakeTimers();
            principalResponse = of(principal1);
            api.authLogin.mockReturnValue(of(principal2) as any);

            // Test
            service = TestBed.inject(AuthService);
            service.login('whatever', 'secret')
                // Verify
                .subscribe({
                    next: p => {
                        expect(api.authLogin).toHaveBeenCalledTimes(1);
                        expect(api.authLogin).toHaveBeenCalledWith({ email: 'whatever', password: 'secret' });
                        expect(p.id).toBe('two');
                    },
                    error:    () => assert.fail(),
                });
            await vi.runAllTimersAsync();
        });

        it('errors on failed login', async () => {
            // Prepare
            principalResponse = of(principal1);
            api.authLogin.mockReturnValue(throwError(() => 'Bad blood'));

            // Test
            service = TestBed.inject(AuthService);
            service.login('whatever', 'secret')
                // Verify
                .subscribe({
                    next:     () => assert.fail(),
                    error:    err => expect(err).toBe('Bad blood'),
                    complete: () => assert.fail(),
                });
        });
    });

    describe('logout', () => {

        it('logs user out', async () => {
            // Prepare
            vi.useFakeTimers();
            principalResponse = of(principal1);
            api.authLogout.mockReturnValue(of(undefined) as any);

            // Test
            service = TestBed.inject(AuthService);
            service.logout()
                // Verify
                .subscribe({
                    next:     () => expect(api.authLogout).toHaveBeenCalledOnce(),
                    error:    () => assert.fail(),
                });
            await vi.runAllTimersAsync();
        });

        it('errors on failed logout', async () => {
            // Prepare
            principalResponse = of(principal1);
            api.authLogout.mockReturnValue(throwError(() => 'ouch!'));

            // Test
            service = TestBed.inject(AuthService);
            service.logout()
                // Verify
                .subscribe({
                    next:     () => assert.fail(),
                    error:    err => expect(err).toBe('ouch!'),
                    complete: () => assert.fail(),
                });
        });
    });
});

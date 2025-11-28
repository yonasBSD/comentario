import { TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { provideMockAuthService, provideMockPrincipalService } from '../_utils/_mocks.spec';
import { AuthGuard } from './auth.guard';

describe('AuthGuard', () => {

    let guard: AuthGuard;

    beforeEach(() => {
        TestBed.configureTestingModule({
            imports: [RouterModule.forRoot([])],
            providers: [
                provideMockAuthService(),
                provideMockPrincipalService(),
            ],
        });
        guard = TestBed.inject(AuthGuard);
    });

    it('is created', () => {
        expect(guard).toBeTruthy();
    });
});

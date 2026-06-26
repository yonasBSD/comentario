import { inject, Injectable } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router, UrlTree } from '@angular/router';
import { AuthService } from '../_services/auth.service';
import { Paths } from '../_utils/consts';
import { Utils } from '../_utils/utils';
import { ToastService } from '../_services/toast.service';
import { PrincipalService } from '../_services/principal.service';

/**
 * Guard class that verifies various authentication and authorisation aspects.
 */
@Injectable({
    providedIn: 'root',
})
export class AuthGuard {

    private readonly router = inject(Router);
    private readonly authSvc = inject(AuthService);
    private readonly toastSvc = inject(ToastService);
    private readonly principalSvc = inject(PrincipalService);

    static readonly hasTokenInNavigation:    CanActivateFn = () => inject(AuthGuard).hasTokenInNavigation();
    static readonly isAuthenticatedMatch:    CanMatchFn    = (_route, segments) => inject(AuthGuard).isAuthenticated(segments.map(u => u.path).join('/'));
    static readonly isAuthenticatedActivate: CanActivateFn = (_route, state) => inject(AuthGuard).isAuthenticated(state.url);
    static readonly isUnauthenticated:       CanActivateFn = () => inject(AuthGuard).isUnauthenticated();

    /**
     * Redirect to home unless there's a token available in the current navigation state.
     */
    hasTokenInNavigation(): true | UrlTree {
        if (!Utils.isHexToken(this.router.currentNavigation()?.extras?.state?.token)) {
            // Add a toast
            this.toastSvc.error({messageId: 'bad-token', keepOnRouteChange: true});
            // Redirect to home
            return this.router.parseUrl(Paths.home);
        }
        return true;
    }

    /**
     * Check whether the user is authenticated and return either true or the login route, wrapped in an observable.
     */
    async isAuthenticated(url: string): Promise<boolean | UrlTree> {
        // User authenticated
        if (await this.principalSvc.principalAsync) {
            return true;
        }

        // Not authenticated: store the original URL and redirect to login
        this.authSvc.afterLoginRedirectUrl = url;
        return this.router.parseUrl(Paths.auth.login);
    }

    /**
     * Check whether the user is not authenticated and return either true or the dashboard route.
     */
    async isUnauthenticated(): Promise<boolean | UrlTree> {
        return !await this.principalSvc.principalAsync || this.router.parseUrl(Paths.manage.dashboard);
    }
}

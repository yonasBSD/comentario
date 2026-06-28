import { Component, effect, inject } from '@angular/core';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { UntilDestroy } from '@ngneat/until-destroy';
import { AuthService } from '../_services/auth.service';
import { Paths } from '../_utils/consts';
import { ToastService } from '../_services/toast.service';
import { ConfigService } from '../_services/config.service';
import { DocEmbedDirective } from '../_directives/doc-embed.directive';
import { PrincipalService } from '../_services/principal.service';

@UntilDestroy()
@Component({
    selector: 'app-home',
    templateUrl: './home.component.html',
    imports: [
        DocEmbedDirective,
    ],
})
export class HomeComponent {

    private readonly routeParams  = inject(ActivatedRoute).snapshot.queryParamMap;
    private readonly router       = inject(Router);
    private readonly authSvc      = inject(AuthService);
    private readonly principalSvc = inject(PrincipalService);
    private readonly toastSvc     = inject(ToastService);

    readonly isAuthenticated = this.principalSvc.isAuthenticated;

    readonly Paths = Paths;
    readonly embedUrl = inject(ConfigService).staticConfig.homeContentUrl;

    /** Handlers to execute when a specific parameter is present */
    private readonly paramHandlers: Record<string, (value: string, allParams: ParamMap) => any> = {
        authToken:          (token, allParams) => this.handleAuth(token, allParams),
        passwordResetToken: token => this.handlePasswordReset(token),
        unsubscribed:       () => this.toastSvc.success('unsubscribed-ok'),
    };

    private canRedirect = true;

    constructor() {
        const ref = effect(() => {
            // Wait for the auth status to become known
            if (!this.principalSvc.isAuthStatusKnown()) {
                return;
            }

            // Handle any startup parameters
            Object.entries(this.paramHandlers)
                .find(([key, handler]) =>
                    this.routeParams.has(key) && (handler(this.routeParams.get(key)!, this.routeParams) || true /* Stop on first match */));

            // If no upcoming redirect and no embed either
            if (this.canRedirect && !this.embedUrl) {
                // Redirect a logged in user to the dashboard, otherwise to the login
                this.router.navigate([this.isAuthenticated() ? Paths.manage.dashboard : Paths.auth.login]);
            }

            // Only run this once
            ref.destroy();
        });
    }

    /**
     * Logs the user in, then redirects to the given path, when provided a token with the 'login' scope.
     */
    private handleAuth(token: string, allParams: ParamMap) {
        // Log in using the provided token
        this.authSvc.loginViaToken(token, false)
            // If there's a return URL, navigate to it
            .subscribe(() => allParams.has('path') && this.router.navigateByUrl(allParams.get('path')!));
    }

    /**
     * Handles password reset, when provided a token with the 'pwd-reset' scope.
     */
    private handlePasswordReset(token: string) {
        this.canRedirect = false;
        this.router.navigate([Paths.auth.resetPassword], {state: {token}});
    }
}

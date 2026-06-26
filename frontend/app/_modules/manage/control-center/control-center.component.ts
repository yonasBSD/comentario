import { Component, inject, OnInit } from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs/operators';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faArrowDownUpAcrossLine, faAt, faChartLine, faChevronRight, faComments, faFileLines, faList, faQuestionCircle, faSignOutAlt, faTachometerAlt, faUsers, faUsersRectangle, faWrench } from '@fortawesome/free-solid-svg-icons';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { Paths } from '../../../_utils/consts';
import { AuthService } from '../../../_services/auth.service';
import { DomainSelectorService } from '../_services/domain-selector.service';
import { CommentService } from '../_services/comment.service';
import { ConfigService } from '../../../_services/config.service';
import { UpdatesBadgeComponent } from '../badges/updates-badge/updates-badge.component';
import { UserAvatarComponent } from '../../tools/user-avatar/user-avatar.component';
import { ConfirmDirective } from '../../tools/_directives/confirm.directive';
import { PrincipalService } from '../../../_services/principal.service';

@UntilDestroy()
@Component({
    selector: 'app-control-center',
    templateUrl: './control-center.component.html',
    styleUrls: ['./control-center.component.scss'],
    imports: [
        FaIconComponent,
        RouterLink,
        RouterLinkActive,
        UpdatesBadgeComponent,
        UserAvatarComponent,
        ConfirmDirective,
        RouterOutlet,
        NgOptimizedImage,
    ],
})
export class ControlCenterComponent implements OnInit {

    private readonly router = inject(Router);
    private readonly authSvc = inject(AuthService);
    private readonly principalSvc = inject(PrincipalService);

    /** Whether the sidebar is open by the user (only applies to small screens). */
    expanded = false;

    /** Domain/user metadata. */
    readonly domainMeta = inject(DomainSelectorService).domainMeta;
    readonly principal = this.principalSvc.principal;
    readonly principalUpdated = this.principalSvc.updatedTime;

    readonly Paths = Paths;

    readonly pendingCommentCount = inject(CommentService).countPending;
    readonly configUpdates = inject(ConfigService).isUpgradable;

    // Icons
    readonly faArrowDownUpAcrossLine = faArrowDownUpAcrossLine;
    readonly faAt                    = faAt;
    readonly faChevronRight          = faChevronRight;
    readonly faChartLine             = faChartLine;
    readonly faComments              = faComments;
    readonly faFileLines             = faFileLines;
    readonly faList                  = faList;
    readonly faQuestionCircle        = faQuestionCircle;
    readonly faSignOutAlt            = faSignOutAlt;
    readonly faTachometerAlt         = faTachometerAlt;
    readonly faUsers                 = faUsers;
    readonly faUsersRectangle        = faUsersRectangle;
    readonly faWrench                = faWrench;

    ngOnInit(): void {
        // Collapse the sidebar on route change
        this.router.events
            .pipe(untilDestroyed(this), filter(e => e instanceof NavigationStart))
            .subscribe(() => this.expanded = false);
    }

    logout() {
        // Log off, then redirect to the home page
        this.authSvc.logout().subscribe(() => this.router.navigate(['/']));
    }

    toggleExpanded() {
        this.expanded = !this.expanded;
    }
}

import { Component, inject, signal } from '@angular/core';
import { form, FormField, validateTree } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faAngleDown, faCalendarXmark, faCircleQuestion, faClone, faEraser, faFileExport, faFileImport, faSnowflake, faTrashAlt } from '@fortawesome/free-solid-svg-icons';
import { NgbCollapseModule } from '@ng-bootstrap/ng-bootstrap';
import { Paths } from '../../../../_utils/consts';
import { ApiGeneralService } from '../../../../../generated-api';
import { ToastService } from '../../../../_services/toast.service';
import { processingStatus } from '../../../../_utils/processing-status';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { DomainBadgeComponent } from '../../badges/domain-badge/domain-badge.component';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { ConfirmDirective } from '../../../tools/_directives/confirm.directive';
import { DomainEventService } from '../../_services/domain-event.service';

@Component({
    selector: 'app-domain-operations',
    templateUrl: './domain-operations.component.html',
    imports: [
        DomainBadgeComponent,
        RouterLink,
        FaIconComponent,
        SpinnerDirective,
        ConfirmDirective,
        NgbCollapseModule,
        FormField,
    ],
})
export class DomainOperationsComponent {

    private readonly router            = inject(Router);
    private readonly toastSvc          = inject(ToastService);
    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly domainEventSvc    = inject(DomainEventService);

    /** The current domain/user metadata. */
    readonly domain = this.domainSelectorSvc.domain;

    isDangerZoneCollapsed = true;

    readonly freezing = processingStatus();
    readonly purging  = processingStatus();
    readonly clearing = processingStatus();
    readonly deleting = processingStatus();

    readonly Paths = Paths;

    /** Purge domain confirmation model. */
    readonly purgeConfirmationModel = signal({
        markedDeleted:      true,
        userCreatedDeleted: false,
    });

    /** Purge domain confirmation form. */
    readonly purgeConfirmationForm = form(this.purgeConfirmationModel, path => {
        validateTree(
            path,
            ({value}) => value().markedDeleted || value().userCreatedDeleted ?
                null :
                {kind: 'action-required', message: 'At least one action needs to be enabled'});
    });

    // Icons
    readonly faAngleDown      = faAngleDown;
    readonly faCalendarXmark  = faCalendarXmark;
    readonly faCircleQuestion = faCircleQuestion;
    readonly faClone          = faClone;
    readonly faEraser         = faEraser;
    readonly faFileExport     = faFileExport;
    readonly faFileImport     = faFileImport;
    readonly faSnowflake      = faSnowflake;
    readonly faTrashAlt       = faTrashAlt;

    get freezeAction(): string {
        return this.domain()?.isReadonly ? $localize`Unfreeze` : $localize`Freeze`;
    }

    delete() {
        const domain = this.domain();
        if (domain) {
            // Run deletion with the API
            this.api.domainDelete(domain.id!)
                .pipe(this.deleting.processing())
                .subscribe(() => {
                    // Deselect the domain
                    this.domainSelectorSvc.selectDomainId(undefined);
                    // Emit a domain event
                    this.domainEventSvc.events.next({kind: 'delete', domain});
                    // Add a toast
                    this.toastSvc.success({messageId: 'domain-deleted', keepOnRouteChange: true});
                    // Navigate to the domain list page
                    this.router.navigate([Paths.manage.domains]);
                });
        }
    }

    purgeDomain() {
        const domain = this.domain();
        if (domain) {
            // Run purging with the API
            this.api.domainPurge(domain.id!, this.purgeConfirmationModel())
                .pipe(this.purging.processing())
                // Add a toast
                .subscribe(r =>
                    this.toastSvc.success({messageId: 'domain-cleared', details: $localize`Removed ${r.commentCount} comment(s)`}));
        }
    }

    clearDomain() {
        const domain = this.domain();
        if (domain) {
            // Run cleaning with the API
            this.api.domainClear(domain.id!)
                .pipe(this.clearing.processing())
                .subscribe(() => {
                    // Add a success toast
                    this.toastSvc.success('domain-cleared');
                    // Reload the domain to reflect updated counters
                    this.domainSelectorSvc.reload();
                });
        }
    }

    toggleFrozen() {
        const domain = this.domain();
        if (domain) {
            // Run toggle with the API
            this.api.domainReadonly(domain.id!, {readonly: !domain.isReadonly})
                .pipe(this.freezing.processing())
                .subscribe(() => {
                    // Add a toast
                    this.toastSvc.success('data-saved');
                    // Reload the details
                    this.domainSelectorSvc.reload();
                });
        }
    }
}

import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faAngleDown, faCalendarXmark, faCircleQuestion, faClone, faEraser, faFileExport, faFileImport, faSnowflake, faTrashAlt } from '@fortawesome/free-solid-svg-icons';
import { NgbCollapseModule } from '@ng-bootstrap/ng-bootstrap';
import { Paths } from '../../../../_utils/consts';
import { ApiGeneralService } from '../../../../../generated-api';
import { ToastService } from '../../../../_services/toast.service';
import { ProcessingStatus } from '../../../../_utils/processing-status';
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
        ReactiveFormsModule,
    ],
})
export class DomainOperationsComponent {

    private readonly router            = inject(Router);
    private readonly toastSvc          = inject(ToastService);
    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly domainEventSvc    = inject(DomainEventService);

    /** The current domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMetaSignal;

    isDangerZoneCollapsed = true;

    readonly freezing = new ProcessingStatus();
    readonly purging  = new ProcessingStatus();
    readonly clearing = new ProcessingStatus();
    readonly deleting = new ProcessingStatus();

    readonly Paths = Paths;

    readonly purgeForm = inject(FormBuilder).nonNullable.group({
        markedDeleted:      true,
        userCreatedDeleted: false,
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
        return this.domainMeta()?.domain?.isReadonly ? $localize`Unfreeze` : $localize`Freeze`;
    }

    delete() {
        const domain = this.domainMeta()?.domain;
        if (domain) {
            // Run deletion with the API
            this.api.domainDelete(domain.id!)
                .pipe(this.deleting.processing())
                .subscribe(() => {
                    // Deselect the domain
                    this.domainSelectorSvc.setDomainId(undefined);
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
        const domain = this.domainMeta()?.domain;
        if (domain) {
            // Run purging with the API
            this.api.domainPurge(domain.id!, this.purgeForm.value)
                .pipe(this.purging.processing())
                // Add a toast
                .subscribe(r =>
                    this.toastSvc.success({messageId: 'domain-cleared', details: $localize`Removed ${r.commentCount} comment(s)`}));
        }
    }

    clearDomain() {
        const domain = this.domainMeta()?.domain;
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
        const domain = this.domainMeta()?.domain;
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

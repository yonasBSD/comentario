import { Component, inject, signal } from '@angular/core';
import { FieldTree, form, FormField, FormRoot } from '@angular/forms/signals';
import { DOCUMENT } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { ApiGeneralService } from '../../../../../generated-api';
import { processingStatus } from '../../../../_utils/processing-status';
import { Paths } from '../../../../_utils/consts';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { ToastService } from '../../../../_services/toast.service';
import { SubmitFormDirective } from '../../../tools/_directives/submit-form.directive';

@Component({
    selector: 'app-domain-export',
    templateUrl: './domain-export.component.html',
    imports: [
        RouterLink,
        SpinnerDirective,
        FormRoot,
        SubmitFormDirective,
        FormField,
    ],
})
export class DomainExportComponent {

    private readonly doc      = inject<Document>(DOCUMENT);
    private readonly router   = inject(Router);
    private readonly api      = inject(ApiGeneralService);
    private readonly toastSvc = inject(ToastService);

    /** The current domain/user metadata. */
    readonly domain = inject(DomainSelectorService).domain;

    readonly domainExportModel = signal({exportAvatars: true});

    readonly domainExportForm = form(this.domainExportModel, {submission: {action: f => this.submit(f)}});

    readonly exporting = processingStatus();

    readonly Paths = Paths;

    async submit(form: FieldTree<ReturnType<typeof this.domainExportModel>>) {
        const domain = this.domain();
        if (!domain) {
            return;
        }

        // Trigger an export and fetch the binary data
        const blob = await this.exporting.asPromise(this.api.domainExport(domain.id!, form().value().exportAvatars));

        // Create a filename
        const filename = `${domain.host}-${new Date().toISOString()}.json.gz`.replaceAll(':', '');

        // Create a link element
        const a = this.doc.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;

        // "Click" the link: this should cause a file download
        a.click();

        // Cleanup
        URL.revokeObjectURL(a.href);

        // Add a toast
        this.toastSvc.success({messageId: 'file-downloaded', details: filename, keepOnRouteChange: true});

        // Go back to the operations page
        await this.router.navigate([Paths.manage.domains, domain.id, 'operations']);
    }
}

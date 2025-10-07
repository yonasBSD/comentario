import { Component, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ApiGeneralService } from '../../../../../generated-api';
import { ProcessingStatus } from '../../../../_utils/processing-status';
import { Paths } from '../../../../_utils/consts';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { ToastService } from '../../../../_services/toast.service';

@Component({
    selector: 'app-domain-export',
    templateUrl: './domain-export.component.html',
    imports: [
        ReactiveFormsModule,
        RouterLink,
        SpinnerDirective,
    ],
})
export class DomainExportComponent {

    private readonly doc      = inject<Document>(DOCUMENT);
    private readonly api      = inject(ApiGeneralService);
    private readonly toastSvc = inject(ToastService);

    /** The current domain/user metadata. */
    readonly domainMeta = inject(DomainSelectorService).domainMetaSignal;

    readonly Paths = Paths;
    readonly exporting = new ProcessingStatus();
    readonly form = inject(FormBuilder).nonNullable.group({
        exportAvatars: true,
    });

    submit() {
        // Mark all controls touched to display validation results
        this.form.markAllAsTouched();

        // Trigger an export if the form is valid
        const domain = this.domainMeta()?.domain;
        if (this.form.valid && domain) {
            this.api.domainExport(domain.id!, this.form.controls.exportAvatars.value)
                .pipe(this.exporting.processing())
                .subscribe(b => {
                    const filename = `${domain.host}-${new Date().toISOString()}.json.gz`.replaceAll(':', '');

                    // Create a link element
                    const a = this.doc.createElement('a');
                    a.href = URL.createObjectURL(b);
                    a.download = filename;

                    // "Click" the link: this should cause a file download
                    a.click();

                    // Cleanup
                    URL.revokeObjectURL(a.href);

                    // Add a toast
                    this.toastSvc.success({messageId: 'file-downloaded', details: filename});
                });
        }
    }
}

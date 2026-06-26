import { Component, effect, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiGeneralService } from '../../../../../../generated-api';
import { processingStatus } from '../../../../../_utils/processing-status';
import { DomainSelectorService } from '../../../_services/domain-selector.service';
import { ToastService } from '../../../../../_services/toast.service';
import { Paths } from '../../../../../_utils/consts';
import { SpinnerDirective } from '../../../../tools/_directives/spinner.directive';
import { ValidatableDirective } from '../../../../tools/_directives/validatable.directive';

@Component({
    selector: 'app-domain-page-edit',
    templateUrl: './domain-page-edit.component.html',
    imports: [
        ReactiveFormsModule,
        SpinnerDirective,
        RouterLink,
        ValidatableDirective,
    ],
})
export class DomainPageEditComponent {

    private readonly router            = inject(Router);
    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);
    private readonly toastSvc          = inject(ToastService);

    /** ID of the domain page to edit. */
    readonly id = input<string>();

    /** Domain/user metadata. */
    readonly domainMeta = this.domainSelectorSvc.domainMeta;

    /** Resource of the domain page being edited. */
    readonly rsPage = rxResource({
        params: () => this.id() ? {id: this.id()!} : undefined,
        stream: ({params}) => this.api.domainPageGet(params.id),
    });

    readonly saving  = processingStatus();
    readonly form = inject(FormBuilder).nonNullable.group({
        readOnly: false,
        path:     [{value: '', disabled: true}, [Validators.required, Validators.pattern(/^\//), Validators.maxLength(2075)]],
        title:    [{value: '', disabled: true}, [Validators.maxLength(100)]],
    });

    constructor() {
        // Load the domain page initially
        const ref = effect(() => {
            if (!this.rsPage.hasValue()) {
                return;
            }

            const page = this.rsPage.value().page;
            this.form.setValue({
                readOnly: !!page?.isReadonly,
                path:     page?.path ?? '',
                title:    page?.title ?? '',
            });

            // Only domain managers are allowed to edit the path/title
            if (this.domainMeta().canManageDomain) {
                this.form.controls.path .enable();
                this.form.controls.title.enable();
            }

            // Only run once
            ref.destroy();
        });
    }

    submit() {
        // Mark all controls touched to display validation results
        this.form.markAllAsTouched();

        // Submit the form if it's valid
        if (this.rsPage.hasValue() && this.form.valid) {
            const page = this.rsPage.value().page!;
            const val = this.form.value;
            this.api.domainPageUpdate(page.id!, {
                    isReadonly: !!val.readOnly,
                    path:       val.path  ?? page.path,
                    title:      val.title ?? page.title,
                })
                .pipe(this.saving.processing())
                .subscribe(() => {
                    // Add a success toast
                    this.toastSvc.success({messageId: 'data-saved', keepOnRouteChange: true});
                    // Go back to the domain page properties
                    this.router.navigate([Paths.manage.domains, page.domainId!, 'pages', page.id]);
                });
        }
    }
}

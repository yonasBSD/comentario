import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe, NgOptimizedImage } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { UntilDestroy } from '@ngneat/until-destroy';
import { ApiGeneralService, ImportResult } from '../../../../../generated-api';
import { processingStatus } from '../../../../_utils/processing-status';
import { Paths } from '../../../../_utils/consts';
import { DomainSelectorService } from '../../_services/domain-selector.service';
import { InfoIconComponent } from '../../../tools/info-icon/info-icon.component';
import { SpinnerDirective } from '../../../tools/_directives/spinner.directive';
import { ConfigService } from '../../../../_services/config.service';
import { FieldTree, form, FormRoot, required, validate } from '@angular/forms/signals';
import { ValidationErrorsDirective } from '../../../tools/validation-errors/validation-errors.directive';
import { SubmitFormDirective } from '../../../tools/_directives/submit-form.directive';

type ImportSource = 'comentario' | 'disqus' | 'wordpress';

@UntilDestroy()
@Component({
    selector: 'app-domain-import',
    templateUrl: './domain-import.component.html',
    styleUrls: ['./domain-import.component.scss'],
    imports: [
        InfoIconComponent,
        FaIconComponent,
        DecimalPipe,
        RouterLink,
        SpinnerDirective,
        NgOptimizedImage,
        ValidationErrorsDirective,
        FormRoot,
        SubmitFormDirective,
    ],
})
export class DomainImportComponent {

    private readonly api               = inject(ApiGeneralService);
    private readonly domainSelectorSvc = inject(DomainSelectorService);

    private readonly maxFileSize = inject(ConfigService).staticConfig.maxImportFileSize;

    /** Target domain ID. */
    readonly domainId = computed(() =>  this.domainSelectorSvc.domain()?.id);

    /** Import result. */
    readonly result = signal<ImportResult | undefined>(undefined);

    readonly Paths = Paths;
    readonly importing = processingStatus();

    readonly importModel = signal({
        source: 'comentario' as ImportSource,
        file:   null as File | null,
    });

    readonly importForm = form(
        this.importModel,
        path => {
            required(path.source);
            required(path.file);
            validate(path.file, ({value}) =>
                (value()?.size ?? 0) > this.maxFileSize ?
                    {kind: 'maxsize', message: $localize`File size must not exceed ${this.maxFileSize} bytes.`} :
                null);
        },
        {submission: {action: f => this.submit(f)}});

    // Icons
    readonly faCheck               = faCheck;
    readonly faExclamationTriangle = faExclamationTriangle;

    setSource(source: ImportSource) {
        this.importForm.source().value.set(source);
    }

    /**
     * Form submit action routine.
     */
    async submit(form: FieldTree<ReturnType<typeof this.importModel>>) {
        // Send the file to the backend for import
        this.result.set(
            await this.importing.asPromise(
                this.api.domainImport(this.domainId()!, form.source().value(), form.file().value()!)));

        // Reload the domain to update its metrics
        this.domainSelectorSvc.reload();
    }

    onFileSelected(event: Event) {
        // We can't bind a FormField to a file input, so we need to handle file selection programmatically
        this.importForm.file().value.set((event.target as HTMLInputElement).files?.[0] ?? null);
    }
}

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { MockComponents, MockProvider } from 'ng-mocks';
import { DomainExportComponent } from './domain-export.component';
import { ApiGeneralService } from '../../../../../generated-api';
import { mockConfigService, mockDomainSelector } from '../../../../_utils/_mocks.spec';
import { InfoIconComponent } from '../../../tools/info-icon/info-icon.component';

describe('DomainExportComponent', () => {

    let component: DomainExportComponent;
    let fixture: ComponentFixture<DomainExportComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    RouterModule.forRoot([]),
                    ReactiveFormsModule,
                    FontAwesomeTestingModule,
                    DomainExportComponent,
                    MockComponents(InfoIconComponent),
                ],
                providers: [
                    MockProvider(ApiGeneralService),
                    mockDomainSelector(),
                    mockConfigService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainExportComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

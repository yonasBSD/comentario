import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { DomainExportComponent } from './domain-export.component';
import { provideMockApiGeneralService, provideMockConfigService, provideMockDomainSelectorService } from '../../../../_utils/_mocks.spec';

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
                ],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockDomainSelectorService(),
                    provideMockConfigService(),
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

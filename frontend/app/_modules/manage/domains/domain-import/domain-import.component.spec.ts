import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterModule } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { FontAwesomeTestingModule } from '@fortawesome/angular-fontawesome/testing';
import { DomainImportComponent } from './domain-import.component';
import { provideMockApiGeneralService, provideMockConfigService, provideMockDomainSelectorService } from '../../../../_utils/_mocks.spec';

describe('DomainImportComponent', () => {

    let component: DomainImportComponent;
    let fixture: ComponentFixture<DomainImportComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [
                    RouterModule.forRoot([]),
                    ReactiveFormsModule,
                    FontAwesomeTestingModule,
                    DomainImportComponent,
                ],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockDomainSelectorService(),
                    provideMockConfigService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(DomainImportComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

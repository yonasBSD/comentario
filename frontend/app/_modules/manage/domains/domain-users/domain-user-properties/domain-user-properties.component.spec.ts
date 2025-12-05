import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainUserPropertiesComponent } from './domain-user-properties.component';
import { provideMockApiGeneralService, provideMockDomainSelectorService } from '../../../../../_utils/_mocks.spec';

describe('DomainUserPropertiesComponent', () => {

    let component: DomainUserPropertiesComponent;
    let fixture: ComponentFixture<DomainUserPropertiesComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainUserPropertiesComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockDomainSelectorService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(DomainUserPropertiesComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

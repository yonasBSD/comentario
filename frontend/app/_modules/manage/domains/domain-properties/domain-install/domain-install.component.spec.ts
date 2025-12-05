import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DomainInstallComponent } from './domain-install.component';
import { MockHighlightDirective, provideMockConfigService, provideMockHighlightLoaderStub } from '../../../../../_utils/_mocks.spec';

describe('DomainInstallComponent', () => {

    let component: DomainInstallComponent;
    let fixture: ComponentFixture<DomainInstallComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DomainInstallComponent, MockHighlightDirective],
                providers: [
                    provideMockHighlightLoaderStub(),
                    provideMockConfigService(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(DomainInstallComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

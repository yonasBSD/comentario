import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ControlCenterComponent } from './control-center.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockAuthService, provideMockCommentService, provideMockConfigService, provideMockConfiguration, provideMockDomainSelectorService } from '../../../_utils/_mocks.spec';

describe('ControlCenterComponent', () => {

    let component: ControlCenterComponent;
    let fixture: ComponentFixture<ControlCenterComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [ControlCenterComponent],
                providers: [
                    provideMockConfiguration(),
                    provideMockApiGeneralService(),
                    provideMockDomainSelectorService(),
                    provideMockConfigService(),
                    provideMockAuthService(),
                    provideMockCommentService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(ControlCenterComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

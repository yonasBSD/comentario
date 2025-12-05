import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DynamicConfigComponent } from './dynamic-config.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockConfigService } from '../../../../_utils/_mocks.spec';

describe('DynamicConfigComponent', () => {

    let component: DynamicConfigComponent;
    let fixture: ComponentFixture<DynamicConfigComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [DynamicConfigComponent],
                providers: [
                    provideMockApiGeneralService(),
                    provideMockConfigService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(DynamicConfigComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfigEditComponent } from './config-edit.component';
import { provideMockActivatedRoute, provideMockApiGeneralService, provideMockConfigService, provideMockToastService } from '../../../../_testing/_mocks';

describe('ConfigEditComponent', () => {

    let component: ConfigEditComponent;
    let fixture: ComponentFixture<ConfigEditComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ConfigEditComponent],
            providers: [
                provideMockApiGeneralService(),
                provideMockToastService(),
                provideMockConfigService(),
                provideMockActivatedRoute(),
            ],
        })
            .compileComponents();
        fixture = TestBed.createComponent(ConfigEditComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

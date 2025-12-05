import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfigManagerComponent } from './config-manager.component';
import { provideMockActivatedRoute } from '../../../../_utils/_mocks.spec';

describe('ConfigManagerComponent', () => {

    let component: ConfigManagerComponent;
    let fixture: ComponentFixture<ConfigManagerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [ConfigManagerComponent],
                providers: [
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();
        fixture = TestBed.createComponent(ConfigManagerComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

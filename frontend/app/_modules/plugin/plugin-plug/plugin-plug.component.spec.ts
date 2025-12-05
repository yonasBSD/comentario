import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PluginPlugComponent } from './plugin-plug.component';
import { provideMockActivatedRoute, provideMockPluginService } from '../../../_utils/_mocks.spec';

describe('PluginPlugComponent', () => {

    let component: PluginPlugComponent;
    let fixture: ComponentFixture<PluginPlugComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [PluginPlugComponent],
                providers: [
                    provideMockActivatedRoute(),
                    provideMockPluginService(),
                ],
            })
            .compileComponents();

        fixture = TestBed.createComponent(PluginPlugComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

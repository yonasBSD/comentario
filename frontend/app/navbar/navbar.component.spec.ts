import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavbarComponent } from './navbar.component';
import { provideMockActivatedRoute, provideMockDocsService, provideMockPluginService, provideMockPrincipalService } from '../_utils/_mocks.spec';

describe('NavbarComponent', () => {
    let component: NavbarComponent;
    let fixture: ComponentFixture<NavbarComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
                imports: [NavbarComponent],
                providers: [
                    provideMockDocsService(),
                    provideMockPluginService(),
                    provideMockPrincipalService(),
                    provideMockActivatedRoute(),
                ],
            })
            .compileComponents();
    });

    beforeEach(() => {
        fixture = TestBed.createComponent(NavbarComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('is created', () => {
        expect(component).toBeTruthy();
    });
});

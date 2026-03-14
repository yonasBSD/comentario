import { Component, DebugElement, inject } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormBuilder, Validators } from '@angular/forms';
import { ValidatableDirective } from './validatable.directive';

@Component({
    template: `
        <input appValidatable type="text" id="inp1">
        <input appValidatable [validateUntouched]="true" type="text" id="inp2">
        <input appValidatable [validityFrom]="control" type="text" id="inp3">
        <input appValidatable [validityFrom]="control" [validateUntouched]="true" type="text" id="inp4">
    `,
    imports: [ValidatableDirective],
})
class TestComponent {
    control = inject(FormBuilder).control('', [Validators.required]);
}

describe('ValidatableDirective', () => {

    let fixture: ComponentFixture<TestComponent>;
    let des: DebugElement[];
    let inputs: HTMLInputElement[];

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ValidatableDirective, TestComponent],
        })
            .compileComponents();
        fixture = TestBed.createComponent(TestComponent);
        fixture.detectChanges();

        // Find the element with an attached directive
        des = fixture.debugElement.queryAll(By.directive(ValidatableDirective));
        inputs = des.map(de => de.nativeElement);
    });

    it('binds to selector', () => {
        expect(des.length).toBe(4);
        expect(inputs.map(i => i.id)).toEqual(['inp1', 'inp2', 'inp3', 'inp4']);
    });

    /**
     * Unit-testing MutationObserver with Karma is incredibly difficult, so we'll rather rely on end-2-end tests instead.
     */
});
